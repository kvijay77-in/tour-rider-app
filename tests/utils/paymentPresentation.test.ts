/**
 * Unit tests for src/utils/paymentPresentation.ts
 */

import {
  canResumeOrder,
  dueItems,
  formatPaise,
  getActivityPaymentRow,
  getActivityPaymentState,
  getOrderStatusPresentation,
  getPaymentStatusView,
  getRequestedPaymentsView,
  isOrderSettled,
  isPaymentsMenuVisible,
  orderDueItems,
  type ActivityPaymentInput,
} from '../../src/utils/paymentPresentation';
import type { EventBootstrap, EventProgressItem } from '../../src/types/event';
import type { PaymentAttemptStatus, PaymentOrder } from '../../src/types/payment';

const NOW = new Date('2026-12-05T10:00:00Z');
const TODAY = '2026-12-05';

const attempt = (status: PaymentAttemptStatus) => ({ status }) as PaymentOrder['latestAttempt'];

function order(overrides: Partial<PaymentOrder> = {}): PaymentOrder {
  const status = overrides.status ?? 'OPEN';
  return {
    orderId: 'ord_1',
    purpose: 'ACTIVITY',
    tourId: 'T1',
    occurrenceId: 'O1',
    activityId: 'FEE',
    title: 'Tour fee',
    notes: null,
    amountPaise: 2500000,
    status,
    displayStatus: status,
    expiresAt: null,
    latestAttempt: null,
    refunds: [],
    ...overrides,
  } as PaymentOrder;
}

const request = (overrides: Partial<PaymentOrder> = {}) => order({
  orderId: 'req_1',
  purpose: 'REQUEST',
  occurrenceId: null,
  activityId: null,
  title: 'Extra night',
  expiresAt: '2026-12-20T00:00:00Z',
  ...overrides,
});

describe('formatPaise', () => {
  it.each([
    [0, '₹0.00'],
    [5, '₹0.05'],
    [100, '₹1.00'],
    [99900, '₹999.00'],
    [123450, '₹1,234.50'],
    [2500000, '₹25,000.00'],
    [12345650, '₹1,23,456.50'],
    [1234567890, '₹1,23,45,678.90'],
    [-123450, '-₹1,234.50'],
  ])('shows %i paise as %s', (paise, expected) => {
    expect(formatPaise(paise)).toBe(expected);
  });
});

describe('order labels', () => {
  it.each([
    [{ status: 'PAID' }, 'Paid'],
    [{ status: 'PAID', displayStatus: 'REFUNDED' }, 'Refunded'],
    [{ status: 'PAID', displayStatus: 'PARTLY_REFUNDED' }, 'Partly refunded'],
    [{ status: 'IN_PROGRESS' }, 'Pending'],
    [{ status: 'OPEN', latestAttempt: attempt('FAILED') }, 'Failed – retry'],
    [{ status: 'OPEN', latestAttempt: attempt('EXPIRED') }, 'Failed – retry'],
    [{ status: 'OPEN' }, 'Due'],
    [{ status: 'OPEN', purpose: 'REQUEST', expiresAt: '2026-12-01T00:00:00Z' }, 'Expired'],
    [{ status: 'EXPIRED' }, 'Expired'],
    [{ status: 'CANCELLED' }, 'Cancelled'],
    [{ status: 'REVERSED' }, 'Reversed'],
  ] as Array<[Partial<PaymentOrder>, string]>)('labels %o', (overrides, label) => {
    expect(getOrderStatusPresentation(order(overrides), NOW).label).toBe(label);
  });
});

describe('canResumeOrder', () => {
  it.each([
    ['IN_PROGRESS', 'INITIATED', true, true],
    ['IN_PROGRESS', 'PENDING', true, true],
    ['IN_PROGRESS', 'PENDING', false, false],
    ['IN_PROGRESS', 'UNKNOWN', true, false],
    ['OPEN', 'PENDING', true, false],
  ] as const)('%s with attempt %s, payments on %s: %s', (status, attemptStatus, enabled, expected) => {
    expect(canResumeOrder(order({ status, latestAttempt: attempt(attemptStatus) }), enabled)).toBe(expected);
  });
});

describe('getActivityPaymentState', () => {
  const payable: ActivityPaymentInput = {
    paymentsEnabled: true,
    occurrenceStatus: 'ACTIVE',
    registrationEnabled: true,
    registered: true,
    permission: { activityId: 'FEE', selfServiceAllowed: true, windowOpen: true, eligible: true },
    applicantEvent: false,
    today: TODAY,
  };
  const state = (overrides: Partial<ActivityPaymentInput>) => (
    getActivityPaymentState({ ...payable, ...overrides })
  );
  const permission = (overrides: object) => ({ ...payable.permission!, ...overrides });
  const pending = order({ status: 'IN_PROGRESS', latestAttempt: attempt('PENDING') });

  it('offers Pay when everything allows it', () => {
    expect(state({})).toEqual({ kind: 'payable', retry: false });
  });

  it('offers Retry after a failed attempt', () => {
    expect(state({ order: order({ latestAttempt: attempt('FAILED') }) }))
      .toEqual({ kind: 'payable', retry: true });
  });

  it.each([
    ['paid', { order: order({ status: 'PAID' }) }, { kind: 'paid' }],
    ['paid with payments off', { order: order({ status: 'PAID' }), paymentsEnabled: false }, { kind: 'paid' }],
    ['expired order', { order: order({ status: 'EXPIRED' }) }, { kind: 'closedOrder' }],
    ['cancelled order', { order: order({ status: 'CANCELLED' }) }, { kind: 'closedOrder' }],
    ['reversed order', { order: order({ status: 'REVERSED' }) }, { kind: 'closedOrder' }],
    ['opted out', { record: { status: 'OPTED_OUT' } }, { kind: 'recorded' }],
    ['completed with payments off', { record: { status: 'COMPLETED' }, paymentsEnabled: false }, { kind: 'recorded' }],
    ['payments off', { paymentsEnabled: false }, { kind: 'desk' }],
    ['planned occurrence', { occurrenceStatus: 'PLANNED' }, { kind: 'unavailable', reason: 'upcoming' }],
    ['completed occurrence', { occurrenceStatus: 'COMPLETED' }, { kind: 'unavailable', reason: 'closed' }],
    ['window not yet open', { permission: permission({ opensOn: '2026-12-06', windowOpen: false }) }, { kind: 'unavailable', reason: 'upcoming' }],
    ['window over', { permission: permission({ windowOpen: false }) }, { kind: 'unavailable', reason: 'closed' }],
    ['self-service off', { permission: permission({ selfServiceAllowed: false }) }, { kind: 'unavailable', reason: 'closed' }],
    ['not registered', { registered: false }, { kind: 'unavailable', reason: 'notEligible' }],
    ['applicant not eligible', { applicantEvent: true, permission: permission({ eligible: false }) }, { kind: 'unavailable', reason: 'notEligible' }],
  ] as Array<[string, Partial<ActivityPaymentInput>, object]>)('%s', (_name, overrides, expected) => {
    expect(state(overrides)).toEqual(expected);
  });

  it('ignores a PENDING progress row, registration when not required and eligibility of rider events', () => {
    expect(state({ record: { status: 'PENDING' } }).kind).toBe('payable');
    expect(state({ registrationEnabled: false, registered: false }).kind).toBe('payable');
    expect(state({ permission: permission({ eligible: undefined }) }).kind).toBe('payable');
  });

  it('resumes a pending payment only while the activity is payable and payments are on', () => {
    expect(state({ order: pending })).toEqual({ kind: 'pending', canResume: true });
    expect(state({ order: pending, paymentsEnabled: false })).toEqual({ kind: 'pending', canResume: false });
    expect(state({ order: pending, permission: permission({ windowOpen: false }) }))
      .toEqual({ kind: 'pending', canResume: false });
    expect(state({ order: order({ status: 'IN_PROGRESS', latestAttempt: attempt('UNKNOWN') }) }))
      .toEqual({ kind: 'pending', canResume: false });
  });
});

describe('dueItems', () => {
  const activity = (activityId: string, name: string, enabled?: boolean) => ({
    activityId, name, sequenceNo: 1, enabled,
  });
  const state = (activityId: string, extra: object = {}) => ({
    activityId,
    selfServiceAllowed: true,
    windowOpen: true,
    payment: { amountPaise: 100000, description: `${activityId} payment` },
    ...extra,
  });
  const bootstrap: EventBootstrap = {
    events: [
      {
        eventId: 'REG',
        eventName: 'Registration',
        participantScope: 'APPLICANT',
        registrationEnabled: false,
        activities: [activity('FEE', 'Tour fee'), activity('FORM', 'Form'), activity('JERSEY', 'Jersey')],
      },
      {
        eventId: 'RIDE',
        eventName: 'Dinner',
        registrationEnabled: true,
        activities: [activity('DINNER', 'Gala dinner'), activity('OFF', 'Disabled', false)],
      },
    ] as EventBootstrap['events'],
    activeOccurrences: [
      {
        eventId: 'REG',
        occurrenceId: 'O1',
        status: 'ACTIVE',
        activitySelfService: [
          state('FEE', { eligible: true }),
          { activityId: 'FORM', selfServiceAllowed: true, eligible: true },
          state('JERSEY', { eligible: true }),
        ],
      },
      {
        eventId: 'RIDE',
        occurrenceId: 'O2',
        status: 'ACTIVE',
        registered: true,
        activitySelfService: [state('DINNER'), state('OFF')],
      },
    ],
  };
  const build = (overrides: Partial<Parameters<typeof dueItems>[0]> = {}) => dueItems({
    tourId: 'T1',
    bootstrap,
    progress: [],
    orders: [],
    paymentsEnabled: true,
    isRider: true,
    today: TODAY,
    now: NOW,
    ...overrides,
  });

  it('lists unpaid activities of registration and tour events', () => {
    const items = build();

    expect(items.map((item) => item.title)).toEqual(['Tour fee', 'Jersey', 'Gala dinner']);
    expect(items[0]).toMatchObject({
      action: 'pay',
      amountPaise: 100000,
      description: 'FEE payment',
      activity: { eventId: 'REG', occurrenceId: 'O1', activityId: 'FEE' },
    });
    expect(items[0]).not.toHaveProperty('orderId');
  });

  it('leaves out opted-out, completed and paid activities', () => {
    const items = build({
      progress: [
        { occurrenceId: 'O1', activityId: 'JERSEY', status: 'OPTED_OUT' },
        { occurrenceId: 'O2', activityId: 'DINNER', status: 'COMPLETED' },
      ] as EventProgressItem[],
      orders: [order({ status: 'PAID' })],
    });

    expect(items).toEqual([]);
  });

  it('leaves out tour events for an applicant without a Rider ID', () => {
    expect(build({ isRider: false }).map((item) => item.title)).toEqual(['Tour fee', 'Jersey']);
  });

  it('leaves out activities that are not open to the rider', () => {
    const closed: EventBootstrap = {
      ...bootstrap,
      activeOccurrences: bootstrap.activeOccurrences.map((occurrence) => ({ ...occurrence, status: 'PLANNED' })),
    };

    expect(build({ bootstrap: closed })).toEqual([]);
  });

  it('retries, and shows pending payments, through the existing order', () => {
    const items = build({
      orders: [
        order({ latestAttempt: attempt('FAILED') }),
        order({
          orderId: 'ord_2',
          occurrenceId: 'O2',
          activityId: 'DINNER',
          status: 'IN_PROGRESS',
          latestAttempt: attempt('PENDING'),
        }),
      ],
    });

    expect(items.map((item) => [item.title, item.action, item.orderId, item.canResume])).toEqual([
      ['Tour fee', 'retry', 'ord_1', false],
      ['Jersey', 'pay', undefined, false],
      ['Gala dinner', 'pending', 'ord_2', true],
    ]);
    expect(items[0]).not.toHaveProperty('activity');
  });

  it('sends the rider to the desk when payments are off, without Resume', () => {
    const items = build({
      paymentsEnabled: false,
      orders: [request(), request({ orderId: 'req_2', status: 'IN_PROGRESS', latestAttempt: attempt('PENDING') })],
    });

    expect(items.map((item) => [item.action, item.canResume])).toEqual([
      ['desk', false], ['pending', false], ['desk', false], ['desk', false], ['desk', false],
    ]);
  });

  it('keeps requests and pending payments when the bootstrap is missing', () => {
    const items = build({
      bootstrap: null,
      orders: [request(), order({ status: 'IN_PROGRESS', latestAttempt: attempt('PENDING') })],
    });

    expect(items.map((item) => [item.orderId, item.action, item.canResume])).toEqual([
      ['req_1', 'pay', false], ['ord_1', 'pending', false],
    ]);
  });
});

describe('orderDueItems', () => {
  it('lists open unexpired requests only, and no activity order that is not pending', () => {
    const items = orderDueItems(
      [
        request({ tourName: 'Coast' }),
        request({ orderId: 'old', expiresAt: '2026-12-01T00:00:00Z' }),
        request({ orderId: 'paid', status: 'PAID' }),
        request({ orderId: 'gone', status: 'CANCELLED' }),
        order({ latestAttempt: attempt('FAILED') }),
      ],
      () => true,
      NOW,
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ orderId: 'req_1', action: 'pay', tourName: 'Coast' });
  });

  it.each([
    [true, 'pay'],
    [false, 'desk'],
    [undefined, 'none'],
  ])('with the tour switch %s offers %s', (enabled, action) => {
    expect(orderDueItems([request()], () => enabled, NOW)[0]?.action).toBe(action);
  });
});

describe('payment status view', () => {
  const view = (overrides: Partial<PaymentOrder>, options: { paymentsEnabled?: boolean; timedOut?: boolean } = {}) => (
    getPaymentStatusView(order(overrides), { paymentsEnabled: true, timedOut: false, now: NOW, ...options })
  );
  const pending = { status: 'IN_PROGRESS' as const, latestAttempt: attempt('PENDING') };

  it('follows the server order', () => {
    expect(view({ status: 'PAID' })).toMatchObject({ phase: 'paid', title: 'Paid', canRetry: false });
    expect(view({ status: 'REVERSED' })).toMatchObject({ phase: 'closed', canRetry: false });
    expect(view({ latestAttempt: attempt('FAILED') })).toMatchObject({ phase: 'failed', canRetry: true });
    expect(view({})).toMatchObject({ phase: 'due', canRetry: true });
    expect(view(pending)).toMatchObject({ phase: 'checking', canResume: true });
    expect(view(pending, { timedOut: true })).toMatchObject({
      phase: 'stillProcessing',
      message: 'We are confirming your payment. You will be notified.',
      canResume: true,
    });
  });

  it('offers no Retry or Resume when payments are off or a request has expired', () => {
    expect(view({ latestAttempt: attempt('FAILED') }, { paymentsEnabled: false }).canRetry).toBe(false);
    expect(view(pending, { paymentsEnabled: false }).canResume).toBe(false);
    expect(view({ purpose: 'REQUEST', expiresAt: '2026-12-01T00:00:00Z' }))
      .toMatchObject({ phase: 'closed', canRetry: false });
  });

  it.each([
    [{ status: 'PAID' }, true],
    [{ status: 'EXPIRED' }, true],
    [{ status: 'OPEN' }, true],
    [{ status: 'OPEN', latestAttempt: attempt('EXPIRED') }, true],
    [{ status: 'OPEN', latestAttempt: attempt('UNKNOWN') }, false],
    [{ status: 'IN_PROGRESS', latestAttempt: attempt('FAILED') }, false],
  ] as Array<[Partial<PaymentOrder>, boolean]>)('%o is settled: %s', (overrides, expected) => {
    expect(isOrderSettled(order(overrides))).toBe(expected);
  });
});

describe('isPaymentsMenuVisible', () => {
  it.each([
    [true, true, false, true],
    [true, false, true, true],
    [true, false, false, false],
    [false, true, true, false],
  ])('configured %s, on %s, history %s: %s', (isConfigured, paymentsEnabled, hasHistory, expected) => {
    expect(isPaymentsMenuVisible({ isConfigured, paymentsEnabled, hasHistory })).toBe(expected);
  });
});

describe('getActivityPaymentRow', () => {
  const input: ActivityPaymentInput = {
    paymentsEnabled: true,
    occurrenceStatus: 'ACTIVE',
    registrationEnabled: false,
    registered: false,
    permission: {
      activityId: 'FEE',
      selfServiceAllowed: true,
      payment: { amountPaise: 100000, description: 'Fee' },
    },
    applicantEvent: false,
    today: TODAY,
  };

  it('is null for an activity without a payment or an order', () => {
    const permission = { activityId: 'FEE', selfServiceAllowed: true };

    expect(getActivityPaymentRow({ ...input, permission })).toBeNull();
    expect(getActivityPaymentRow({ ...input, permission: undefined })).toBeNull();
  });

  it('shows an order of a past occurrence without offering to pay it', () => {
    const row = getActivityPaymentRow({
      ...input,
      permission: undefined,
      paymentsEnabled: false,
      order: order({ latestAttempt: attempt('FAILED') }),
    });

    expect(row).toMatchObject({ amountPaise: 2500000, state: { kind: 'unavailable', reason: 'closed' } });
  });

  it('hides the badge of an unpaid order once opted out', () => {
    const row = getActivityPaymentRow({
      ...input,
      record: { status: 'OPTED_OUT' },
      order: order({ latestAttempt: attempt('FAILED') }),
    });

    expect(row).not.toHaveProperty('badge');
  });
});

describe('getRequestedPaymentsView', () => {
  it.each([
    [undefined, undefined],
    [{}, undefined],
    [{ view: 'all' as const }, 'all'],
    [{ view: 'thisTour' as const, tourId: 'T9' }, 'thisTour'],
    [{ tourId: 'T1' }, 'thisTour'],
    [{ tourId: 'T9' }, 'all'],
  ])('%o asks for %s', (params, view) => {
    expect(getRequestedPaymentsView(params, 'T1')).toBe(view);
  });
});
