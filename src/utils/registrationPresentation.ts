/**
 * Presentation logic for the tour registration journey.
 *
 * Eligibility, windows and self-service come from the backend bootstrap flags
 * (`eligible`, `windowOpen`, `selfServiceAllowed`); nothing is recomputed here.
 * Those flags ignore the tour's status, so actions also require an OPEN tour.
 */

import { COLORS } from '../constants/colors';
import { getActivityFormFields } from './activityInputs';
import { todayUtc } from './dateFormatter';
import { getActivityPaymentRow, type ActivityPaymentRow } from './paymentPresentation';
import type {
  EventActivity,
  EventBootstrapActivityPermission,
  EventBootstrapOccurrence,
  EventDefinition,
  EventProgressItem,
} from '../types/event';
import type { PaymentOrder } from '../types/payment';
import { TourStatus } from '../types/tour';
import type { ApplicantStatus, MyApplication, SubmittedInputs } from '../types/registration';

const STATUS_PRESENTATION: Record<ApplicantStatus, { label: string; color: string }> = {
  PRE_REGISTERED: { label: 'Pre-registered', color: COLORS.info },
  CONFIRMED: { label: 'Confirmed', color: COLORS.success },
  WAIT_LISTED: { label: 'Wait-listed', color: COLORS.warning },
  NOT_ACCEPTED: { label: 'Not accepted', color: COLORS.danger },
  TOUR_FEE_PAID: { label: 'Tour fee paid', color: COLORS.success },
  REGISTERED: { label: 'Registered', color: COLORS.success },
  WITHDRAWN: { label: 'Withdrawn', color: COLORS.gray[500] },
};

export function getApplicantStatusPresentation(
  status: string,
  statusLabel?: string,
): { label: string; color: string } {
  const known = STATUS_PRESENTATION[status as ApplicantStatus];
  return {
    label: statusLabel || known?.label || status,
    color: known?.color ?? COLORS.gray[500],
  };
}

export type TimelineState = 'done' | 'open' | 'upcoming' | 'closed' | 'notEligible';

const TIMELINE_STATE_PRESENTATION: Record<TimelineState, { label: string; color: string }> = {
  done: { label: 'Done', color: COLORS.success },
  open: { label: 'Open', color: COLORS.info },
  upcoming: { label: 'Upcoming', color: COLORS.gray[500] },
  closed: { label: 'Closed', color: COLORS.gray[500] },
  notEligible: { label: 'Not eligible', color: COLORS.gray[400] },
};

export function getTimelineStatePresentation(state: TimelineState): { label: string; color: string } {
  return TIMELINE_STATE_PRESENTATION[state];
}

/** `inputs`: submit a form; `withdraw`: confirm first; `complete`: single tap. */
export type RegistrationAction = 'inputs' | 'withdraw' | 'complete';

export interface TimelineItem {
  activity: EventActivity;
  state: TimelineState;
  opensOn?: string;
  closesOn?: string;
  /** The action the rider may take now, or null. */
  action: RegistrationAction | null;
  /** True when it is open but only the organizers can record it. */
  staffHandled: boolean;
  submitted?: SubmittedInputs;
  enabledInputOptions?: Record<string, string[]>;
  /** Set for an activity that is completed by paying; it then has no `action`. */
  payment?: ActivityPaymentRow;
  /** The rider may opt out of a payment activity now. */
  canOptOut: boolean;
  optedOut: boolean;
  /** Its record was created by a payment. */
  paid: boolean;
}

/** The activity that creates the application. */
export function getEntryActivity(event: EventDefinition | null): EventActivity | null {
  return event?.activities.find((activity) => activity.effect === 'CREATE_PARTICIPANT') ?? null;
}

/**
 * The tour's registration event: the first preferred ID that is an APPLICANT
 * event, else one with an active, then any current occurrence, else the first.
 */
export function selectRegistrationEvent(
  events: EventDefinition[],
  occurrences: EventBootstrapOccurrence[],
  preferredEventIds: Array<string | undefined>,
): EventDefinition | null {
  const applicantEvents = events.filter((event) => event.participantScope === 'APPLICANT');
  const preferred = preferredEventIds
    .map((eventId) => applicantEvents.find((event) => event.eventId === eventId))
    .find((event) => event !== undefined);
  if (preferred) return preferred;

  const withOccurrence = (status?: string) => applicantEvents.find((event) => occurrences.some(
    (occurrence) => occurrence.eventId === event.eventId && (!status || occurrence.status === status),
  ));
  return withOccurrence('ACTIVE') ?? withOccurrence() ?? applicantEvents[0] ?? null;
}

/** The event's active occurrence, else its earliest planned one. */
export function selectRegistrationOccurrence(
  occurrences: EventBootstrapOccurrence[],
  eventId?: string,
): EventBootstrapOccurrence | null {
  const own = occurrences
    .filter((occurrence) => occurrence.eventId === eventId)
    .sort((left, right) => (left.startDate ?? '').localeCompare(right.startDate ?? ''));
  return own.find((occurrence) => occurrence.status === 'ACTIVE') ?? own[0] ?? null;
}

function activityPermission(
  occurrence: EventBootstrapOccurrence | null,
  activityId: string,
): EventBootstrapActivityPermission | undefined {
  return occurrence?.activitySelfService?.find((item) => item.activityId === activityId);
}

/** Whether the backend allows the rider to act on the activity right now. */
function isAvailableToRider(
  occurrence: EventBootstrapOccurrence | null,
  permission?: EventBootstrapActivityPermission,
): boolean {
  return occurrence?.status === 'ACTIVE'
    && permission?.selfServiceAllowed === true
    && permission.eligible === true
    && permission.windowOpen === true;
}

export function canPreRegister(
  tourStatus: TourStatus,
  event: EventDefinition | null,
  occurrence: EventBootstrapOccurrence | null,
): boolean {
  const entry = getEntryActivity(event);
  if (tourStatus !== TourStatus.OPEN || !entry || entry.enabled === false) return false;
  return isAvailableToRider(occurrence, activityPermission(occurrence, entry.activityId));
}

function timelineState(input: {
  done: boolean;
  inRegistration: boolean;
  occurrence: EventBootstrapOccurrence | null;
  permission?: EventBootstrapActivityPermission;
  opensOn?: string;
  closesOn?: string;
  today: string;
}): TimelineState {
  const { done, inRegistration, occurrence, permission, opensOn, closesOn, today } = input;
  if (done) return 'done';
  if (!inRegistration) return 'closed';
  if (closesOn && today > closesOn) return 'closed';
  if (opensOn && today < opensOn) return 'upcoming';
  if (!occurrence) return 'closed';
  if (occurrence.status !== 'ACTIVE') return 'upcoming';
  if (permission?.windowOpen === false) return 'closed';
  return permission?.eligible === true ? 'open' : 'notEligible';
}

function actionFor(
  activity: EventActivity,
  recordedInOccurrence: boolean,
): RegistrationAction | null {
  const hasForm = getActivityFormFields(activity).length > 0;
  switch (activity.effect ?? 'NONE') {
    case 'CAPTURE_INPUT':
      // Can be submitted again while open; the latest values win.
      return hasForm ? 'inputs' : null;
    case 'WITHDRAW_PARTICIPANT':
      return recordedInOccurrence ? null : 'withdraw';
    case 'NONE':
      if (recordedInOccurrence) return null;
      return hasForm ? 'inputs' : 'complete';
    default:
      // Pre-registration has its own screen; decisions and Rider IDs are staff-only.
      return null;
  }
}

/** The registration event's activities in order, with state and rider action. */
export function buildRegistrationTimeline(input: {
  tourStatus: TourStatus;
  event: EventDefinition;
  occurrence: EventBootstrapOccurrence | null;
  records: EventProgressItem[];
  application: MyApplication;
  /** The rider's orders of the tour. */
  orders?: PaymentOrder[];
  /** Online payments are on for the tour. */
  paymentsEnabled?: boolean;
  today?: string;
}): TimelineItem[] {
  const { tourStatus, event, occurrence, records, application, today = todayUtc() } = input;
  const { orders = [], paymentsEnabled = false } = input;
  const inRegistration = tourStatus === TourStatus.OPEN;
  const eventRecords = records.filter((record) => record.eventId === event.eventId && record.status !== 'PENDING');

  return [...event.activities]
    .filter((activity) => activity.enabled !== false)
    .sort((left, right) => left.sequenceNo - right.sequenceNo)
    .map((activity) => {
      const permission = activityPermission(occurrence, activity.activityId);
      const activityRecords = eventRecords.filter((record) => record.activityId === activity.activityId);
      const submitted = application.activityInputs?.[activity.activityId];
      const order = orders.find((item) => (
        item.occurrenceId === occurrence?.occurrenceId && item.activityId === activity.activityId
      ));
      const paidRecord = activityRecords.find((record) => record.paymentOrderId);
      let payment = getActivityPaymentRow({
        order,
        record: paidRecord ?? activityRecords[0],
        paymentsEnabled,
        // Outside registration nothing can be paid for.
        occurrenceStatus: inRegistration ? occurrence?.status : undefined,
        registrationEnabled: false,
        registered: false,
        permission,
        applicantEvent: true,
        today,
      });
      if (payment?.state.kind === 'desk' && !inRegistration) {
        payment = { ...payment, state: { kind: 'unavailable', reason: 'closed' } };
      }
      const done = activityRecords.length > 0
        || payment?.state.kind === 'paid'
        || submitted !== undefined
        // An application exists, so pre-registration has happened.
        || activity.effect === 'CREATE_PARTICIPANT';
      const opensOn = permission?.opensOn ?? activity.opensOn;
      const closesOn = permission?.closesOn ?? activity.closesOn;
      const available = inRegistration && isAvailableToRider(occurrence, permission);
      const state = timelineState({ done, inRegistration, occurrence, permission, opensOn, closesOn, today });
      const recordedInOccurrence = activityRecords.some(
        (record) => record.occurrenceId === occurrence?.occurrenceId,
      );

      return {
        activity,
        state,
        opensOn,
        closesOn,
        action: available && !payment ? actionFor(activity, recordedInOccurrence) : null,
        staffHandled: state === 'open' && permission?.selfServiceAllowed === false,
        submitted,
        enabledInputOptions: permission?.enabledInputOptions,
        ...(payment ? { payment } : {}),
        canOptOut: available
          && Boolean(permission?.payment)
          && activity.allowOptOut === true
          && activityRecords.length === 0
          && order?.status !== 'IN_PROGRESS'
          && order?.status !== 'PAID',
        optedOut: Boolean(payment) && activityRecords.some((record) => record.status === 'OPTED_OUT'),
        paid: paidRecord !== undefined,
      };
    });
}
