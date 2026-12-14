/**
 * How payments are shown, and when they can be made. Pure functions.
 *
 * Eligibility, windows and self-service come from the backend bootstrap flags;
 * nothing is recomputed here, and the backend checks everything again when a
 * payment starts.
 *
 * See docs/design/payments.md § When Pay is shown.
 */

import { COLORS } from '../constants/colors';
import { todayUtc } from './dateFormatter';
import type {
  EventBootstrap,
  EventBootstrapActivityPermission,
  EventOccurrenceStatus,
  EventProgressItem,
} from '../types/event';
import type { ActivityOrderRequest, PaymentOrder } from '../types/payment';

/** Paise as rupees with Indian grouping, for example `₹1,23,456.50`. */
export function formatPaise(amountPaise: number): string {
  const sign = amountPaise < 0 ? '-' : '';
  const total = Math.abs(Math.round(amountPaise));
  const rupees = String(Math.floor(total / 100));
  const paise = String(total % 100).padStart(2, '0');
  // The last three digits form one group; the digits before them go in pairs.
  const head = rupees.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const grouped = head ? `${head},${rupees.slice(-3)}` : rupees;
  return `${sign}₹${grouped}.${paise}`;
}

// ---------------------------------------------------------------------------
// Order state
// ---------------------------------------------------------------------------

/** The latest attempt ended without paying. */
export function hasFailedAttempt(order: Pick<PaymentOrder, 'latestAttempt'>): boolean {
  const status = order.latestAttempt?.status;
  return status === 'FAILED' || status === 'EXPIRED';
}

/** A request past its expiry can no longer be paid. */
export function isRequestExpired(
  order: Pick<PaymentOrder, 'purpose' | 'status' | 'expiresAt'>,
  now: Date = new Date(),
): boolean {
  return order.purpose === 'REQUEST'
    && order.status === 'OPEN'
    && order.expiresAt !== null
    && Date.parse(order.expiresAt) <= now.getTime();
}

export function getOrderStatusPresentation(
  order: PaymentOrder,
  now: Date = new Date(),
): { label: string; color: string } {
  if (order.displayStatus === 'REFUNDED') return { label: 'Refunded', color: COLORS.gray[500] };
  if (order.displayStatus === 'PARTLY_REFUNDED') return { label: 'Partly refunded', color: COLORS.info };
  switch (order.status) {
    case 'PAID':
      return { label: 'Paid', color: COLORS.success };
    case 'IN_PROGRESS':
      return { label: 'Pending', color: COLORS.warning };
    case 'OPEN':
      if (isRequestExpired(order, now)) return { label: 'Expired', color: COLORS.gray[500] };
      return hasFailedAttempt(order)
        ? { label: 'Failed – retry', color: COLORS.danger }
        : { label: 'Due', color: COLORS.info };
    case 'EXPIRED':
      return { label: 'Expired', color: COLORS.gray[500] };
    case 'CANCELLED':
      return { label: 'Cancelled', color: COLORS.gray[500] };
    case 'REVERSED':
      return { label: 'Reversed', color: COLORS.danger };
    default:
      return { label: order.status, color: COLORS.gray[500] };
  }
}

/** Resume reopens a payment whose attempt is still pending; never for `UNKNOWN`. */
export function canResumeOrder(order: PaymentOrder, paymentsEnabled: boolean): boolean {
  const attempt = order.latestAttempt?.status;
  return paymentsEnabled
    && order.status === 'IN_PROGRESS'
    && (attempt === 'INITIATED' || attempt === 'PENDING');
}

/** Nothing more will happen to the order without another action of the rider. */
export function isOrderSettled(order: PaymentOrder): boolean {
  if (order.status === 'IN_PROGRESS') return false;
  if (order.status !== 'OPEN') return true;
  // An open order settles on a failed attempt, or when nothing was ever tried.
  return order.latestAttempt === null || hasFailedAttempt(order);
}

export interface PaymentStatusView {
  phase: 'paid' | 'due' | 'failed' | 'closed' | 'checking' | 'stillProcessing';
  title: string;
  message: string;
  canResume: boolean;
  canRetry: boolean;
}

/** What the Payment status screen says about an order. */
export function getPaymentStatusView(
  order: PaymentOrder,
  { paymentsEnabled, timedOut, now = new Date() }: {
    paymentsEnabled: boolean;
    /** Polling ended without a result. */
    timedOut: boolean;
    now?: Date;
  },
): PaymentStatusView {
  const view = {
    title: getOrderStatusPresentation(order, now).label,
    canResume: false,
    canRetry: false,
  };

  if (order.status === 'PAID') {
    return { ...view, phase: 'paid', message: 'Your payment was received.' };
  }
  if (order.status === 'EXPIRED' || order.status === 'CANCELLED' || order.status === 'REVERSED'
    || isRequestExpired(order, now)) {
    return { ...view, phase: 'closed', message: 'This payment can no longer be made.' };
  }
  if (order.status === 'OPEN' && isOrderSettled(order)) {
    const failed = hasFailedAttempt(order);
    return {
      ...view,
      phase: failed ? 'failed' : 'due',
      title: failed ? 'Payment failed' : 'Payment due',
      message: failed ? 'No money was taken for this attempt.' : 'This payment has not been made.',
      canRetry: paymentsEnabled,
    };
  }

  const canResume = canResumeOrder(order, paymentsEnabled);
  return timedOut
    ? {
      ...view,
      canResume,
      phase: 'stillProcessing',
      title: 'Still processing',
      message: 'We are confirming your payment. You will be notified.',
    }
    : { ...view, canResume, phase: 'checking', title: 'Checking your payment', message: 'This can take a moment.' };
}

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

export type ActivityPaymentState =
  | { kind: 'paid' }
  | { kind: 'pending'; canResume: boolean }
  /** The order is expired, cancelled or reversed. */
  | { kind: 'closedOrder' }
  /** Completed or opted out without a payment to make. */
  | { kind: 'recorded' }
  /** Payments are off: pay at the organizer's desk. */
  | { kind: 'desk' }
  | { kind: 'unavailable'; reason: 'upcoming' | 'closed' | 'notEligible' }
  | { kind: 'payable'; retry: boolean };

export interface ActivityPaymentInput {
  /** The tour's order with this `occurrenceId` and `activityId`. */
  order?: PaymentOrder;
  /** The rider's record of the activity in this occurrence. */
  record?: Pick<EventProgressItem, 'status' | 'paymentOrderId'>;
  paymentsEnabled: boolean;
  occurrenceStatus?: EventOccurrenceStatus;
  registrationEnabled: boolean;
  registered: boolean;
  permission?: EventBootstrapActivityPermission;
  /** Registration (APPLICANT) events also need `eligible`. */
  applicantEvent: boolean;
  today?: string;
}

function unavailableReason(input: ActivityPaymentInput): 'upcoming' | 'closed' | 'notEligible' | null {
  const { occurrenceStatus, permission, today = todayUtc() } = input;
  if (occurrenceStatus === 'PLANNED') return 'upcoming';
  if (occurrenceStatus !== 'ACTIVE') return 'closed';
  if (permission?.opensOn && today < permission.opensOn) return 'upcoming';
  if (permission?.windowOpen === false) return 'closed';
  if (input.applicantEvent && permission?.eligible !== true) return 'notEligible';
  if (input.registrationEnabled && !input.registered) return 'notEligible';
  return permission?.selfServiceAllowed === true ? null : 'closed';
}

/** The payment state of an activity that has a payment block. */
export function getActivityPaymentState(input: ActivityPaymentInput): ActivityPaymentState {
  const { order, record, paymentsEnabled } = input;
  const recorded = record !== undefined && record.status !== 'PENDING';
  const reason = unavailableReason(input);

  if (order?.status === 'PAID') return { kind: 'paid' };
  if (order?.status === 'IN_PROGRESS') {
    return {
      kind: 'pending',
      canResume: !recorded && reason === null && canResumeOrder(order, paymentsEnabled),
    };
  }
  if (order && order.status !== 'OPEN') return { kind: 'closedOrder' };
  if (recorded) return { kind: 'recorded' };
  if (!paymentsEnabled) return { kind: 'desk' };
  if (reason) return { kind: 'unavailable', reason };
  return { kind: 'payable', retry: order !== undefined && hasFailedAttempt(order) };
}

export const DESK_MESSAGE = 'Pay at the organizer\'s desk';

export const UNAVAILABLE_LABELS: Record<'upcoming' | 'closed' | 'notEligible', string> = {
  upcoming: 'Upcoming',
  closed: 'Closed',
  notEligible: 'Not eligible',
};

/** What an activity row shows about its payment. */
export interface ActivityPaymentRow {
  amountPaise: number;
  description?: string;
  state: ActivityPaymentState;
  /** The order whose status badge the row shows, if any. */
  badge?: PaymentOrder;
}

/** Null when the activity has neither a payment block nor an order. */
export function getActivityPaymentRow(input: ActivityPaymentInput): ActivityPaymentRow | null {
  const { order, record } = input;
  const payment = input.permission?.payment;
  const amountPaise = order?.amountPaise ?? payment?.amountPaise;
  if (amountPaise === undefined) return null;

  let state = getActivityPaymentState(input);
  // Only the payment block says an activity can be paid for.
  if (!payment && (state.kind === 'payable' || state.kind === 'desk')) {
    state = { kind: 'unavailable', reason: 'closed' };
  }

  // The record's Paid badge already says so.
  const saysPaidTwice = order?.displayStatus === 'PAID' && Boolean(record?.paymentOrderId);
  // An opted-out activity's unpaid order is of no interest.
  const leftUnpaid = state.kind === 'recorded' && order?.status === 'OPEN';

  return {
    amountPaise,
    ...(payment ? { description: payment.description } : {}),
    state,
    ...(order && !saysPaidTwice && !leftUnpaid ? { badge: order } : {}),
  };
}

// ---------------------------------------------------------------------------
// Due items
// ---------------------------------------------------------------------------

export interface DueItem {
  key: string;
  tourId: string;
  tourName?: string;
  title: string;
  description?: string;
  amountPaise: number;
  /**
   * `desk`: payments are off. `none`: whether they are on could not be read,
   * so nothing is offered.
   */
  action: 'pay' | 'retry' | 'pending' | 'desk' | 'none';
  canResume: boolean;
  orderId?: string;
  /** Set for an activity that has no order yet. */
  activity?: ActivityOrderRequest;
  expiresAt?: string;
}

function itemFromOrder(order: PaymentOrder, action: DueItem['action'], canResume = false): DueItem {
  return {
    key: order.orderId,
    orderId: order.orderId,
    tourId: order.tourId,
    ...(order.tourName ? { tourName: order.tourName } : {}),
    title: order.title,
    ...(order.notes ? { description: order.notes } : {}),
    ...(order.expiresAt ? { expiresAt: order.expiresAt } : {}),
    amountPaise: order.amountPaise,
    action,
    canResume,
  };
}

/**
 * What is due from orders alone: open and pending requests, and pending
 * activity payments. `enabledFor` returns undefined when unknown.
 */
export function orderDueItems(
  orders: PaymentOrder[],
  enabledFor: (tourId: string) => boolean | undefined,
  now: Date = new Date(),
): DueItem[] {
  return orders.flatMap((order) => {
    const enabled = enabledFor(order.tourId);
    if (order.status === 'IN_PROGRESS') {
      // An activity can be resumed only where the activity is known to be payable.
      const canResume = order.purpose === 'REQUEST' && canResumeOrder(order, enabled === true);
      return [itemFromOrder(order, 'pending', canResume)];
    }
    if (order.purpose !== 'REQUEST' || order.status !== 'OPEN' || isRequestExpired(order, now)) return [];
    if (enabled === undefined) return [itemFromOrder(order, 'none')];
    if (!enabled) return [itemFromOrder(order, 'desk')];
    return [itemFromOrder(order, hasFailedAttempt(order) ? 'retry' : 'pay')];
  });
}

/**
 * What is due for the tour context: requests, pending payments and the unpaid
 * activities that are open to the rider. The bootstrap must be unfiltered, so
 * that it includes registration (APPLICANT) events.
 */
export function dueItems({
  tourId,
  bootstrap,
  progress,
  orders,
  paymentsEnabled,
  isRider,
  today = todayUtc(),
  now = new Date(),
}: {
  tourId: string;
  bootstrap: EventBootstrap | null;
  /** The rider's records, under the Rider ID and the pre-registration ID. */
  progress: EventProgressItem[];
  /** The tour's orders. */
  orders: PaymentOrder[];
  paymentsEnabled: boolean;
  /** The rider has a Rider ID; without one only registration events apply. */
  isRider: boolean;
  today?: string;
  now?: Date;
}): DueItem[] {
  const activityItems: DueItem[] = [];
  const listedOrders = new Set<string>();

  for (const occurrence of bootstrap?.activeOccurrences ?? []) {
    const event = bootstrap?.events.find((candidate) => candidate.eventId === occurrence.eventId);
    if (!event) continue;
    const applicantEvent = event.participantScope === 'APPLICANT';
    if (!applicantEvent && !isRider) continue;

    for (const permission of occurrence.activitySelfService ?? []) {
      const activity = event.activities.find((item) => item.activityId === permission.activityId);
      const { payment } = permission;
      if (!payment || !activity || activity.enabled === false) continue;

      const sameActivity = (item: { occurrenceId: string | null; activityId: string | null }) => (
        item.occurrenceId === occurrence.occurrenceId && item.activityId === activity.activityId
      );
      const order = orders.find(sameActivity);
      // Whether it is open to the rider does not depend on the payments switch.
      const state = getActivityPaymentState({
        order,
        record: progress.find((record) => sameActivity(record) && record.status !== 'PENDING'),
        paymentsEnabled: true,
        occurrenceStatus: occurrence.status,
        registrationEnabled: !applicantEvent && event.registrationEnabled,
        registered: occurrence.registered ?? false,
        permission,
        applicantEvent,
        today,
      });
      if (state.kind !== 'payable' && state.kind !== 'pending') continue;

      if (order) listedOrders.add(order.orderId);
      const action = state.kind === 'pending'
        ? 'pending'
        : !paymentsEnabled ? 'desk' : state.retry ? 'retry' : 'pay';
      activityItems.push({
        key: `${occurrence.occurrenceId}#${activity.activityId}`,
        tourId,
        title: activity.name,
        description: payment.description,
        amountPaise: order?.amountPaise ?? payment.amountPaise,
        action,
        canResume: state.kind === 'pending' && state.canResume && paymentsEnabled,
        ...(order
          ? { orderId: order.orderId }
          : {
            activity: {
              eventId: event.eventId,
              occurrenceId: occurrence.occurrenceId,
              activityId: activity.activityId,
            },
          }),
      });
    }
  }

  const rest = orders.filter((order) => !listedOrders.has(order.orderId));
  return [...orderDueItems(rest, () => paymentsEnabled, now), ...activityItems];
}

// ---------------------------------------------------------------------------
// Menu and views
// ---------------------------------------------------------------------------

/**
 * The Payments view a navigation asks for: the named one, else by whether the
 * named tour is the tour context. Undefined when it asks for neither.
 */
export function getRequestedPaymentsView(
  params: { view?: 'thisTour' | 'all'; tourId?: string } | undefined,
  activeTourId: string | undefined,
): 'thisTour' | 'all' | undefined {
  if (params?.view) return params.view;
  if (!params?.tourId) return undefined;
  return params.tourId === activeTourId ? 'thisTour' : 'all';
}

/** Payments is in the menu when payments can be made, or there is history to read. */
export function isPaymentsMenuVisible({ isConfigured, paymentsEnabled, hasHistory }: {
  isConfigured: boolean;
  /** For the tour context. */
  paymentsEnabled: boolean;
  hasHistory: boolean;
}): boolean {
  return isConfigured && (paymentsEnabled || hasHistory);
}
