import {
  buildRegistrationTimeline,
  canPreRegister,
  getApplicantStatusPresentation,
  selectRegistrationEvent,
  selectRegistrationOccurrence,
} from '../../src/utils/registrationPresentation';
import type {
  EventActivity,
  EventBootstrapActivityPermission,
  EventBootstrapOccurrence,
  EventDefinition,
} from '../../src/types/event';
import { TourStatus } from '../../src/types/tour';
import type { MyApplication } from '../../src/types/registration';

const activities: EventActivity[] = [
  { activityId: 'PRE', name: 'Pre-register', sequenceNo: 1, effect: 'CREATE_PARTICIPANT' },
  { activityId: 'FEE', name: 'Fee', sequenceNo: 2, effect: 'SET_STATUS' },
  {
    activityId: 'ADD',
    name: 'Add-ons',
    sequenceNo: 3,
    effect: 'CAPTURE_INPUT',
    inputFields: [{ key: 'addons', label: 'Add-ons', type: 'MULTI_SELECT' }],
  },
  { activityId: 'OUT', name: 'Withdraw', sequenceNo: 4, effect: 'WITHDRAW_PARTICIPANT' },
];

const event: EventDefinition = {
  eventId: 'EVT-REG',
  eventName: 'Registration',
  eventType: 'SINGLE',
  location: 'Online',
  sequenceEnforced: false,
  registrationEnabled: false,
  participantScope: 'APPLICANT',
  activities,
};

function permission(
  activityId: string,
  overrides: Partial<EventBootstrapActivityPermission> = {},
): EventBootstrapActivityPermission {
  return {
    activityId,
    selfServiceAllowed: true,
    eligible: true,
    windowOpen: true,
    opensOn: '2026-12-01',
    closesOn: '2026-12-31',
    ...overrides,
  };
}

function occurrence(
  permissions: EventBootstrapActivityPermission[],
  overrides: Partial<EventBootstrapOccurrence> = {},
): EventBootstrapOccurrence {
  return {
    eventId: 'EVT-REG',
    occurrenceId: 'O1',
    status: 'ACTIVE',
    startDate: '2026-12-01',
    activitySelfService: permissions,
    ...overrides,
  };
}

const application: MyApplication = { preRegistrationId: 'P1', profileId: 'prof', status: 'CONFIRMED' };
const today = '2026-12-10';

describe('buildRegistrationTimeline', () => {
  const items = (
    permissions: EventBootstrapActivityPermission[],
    extra: Partial<Parameters<typeof buildRegistrationTimeline>[0]> = {},
  ) => buildRegistrationTimeline({
    tourStatus: TourStatus.OPEN,
    event, application, records: [], occurrence: occurrence(permissions), today, ...extra,
  });

  it('marks states and offers only backend-permitted actions', () => {
    const result = items([
      permission('PRE', { eligible: false }),
      permission('FEE', { selfServiceAllowed: false }),
      permission('ADD'),
      permission('OUT', { eligible: false }),
    ]);

    expect(result.map((item) => [item.activity.activityId, item.state, item.action])).toEqual([
      ['PRE', 'done', null],
      ['FEE', 'open', null],
      ['ADD', 'open', 'inputs'],
      ['OUT', 'notEligible', null],
    ]);
    expect(result[1]?.staffHandled).toBe(true);
  });

  it('shows upcoming and closed windows', () => {
    const result = items([
      permission('FEE', { windowOpen: false, opensOn: '2026-12-20' }),
      permission('ADD', { windowOpen: false, closesOn: '2026-12-05' }),
      permission('OUT'),
    ]);

    expect(result.map((item) => item.state).slice(1)).toEqual(['upcoming', 'closed', 'open']);
    expect(result[2]?.action).toBeNull();
  });

  it('offers nothing while the occurrence is only planned or gone', () => {
    const planned = buildRegistrationTimeline({
      tourStatus: TourStatus.OPEN,
      event,
      application,
      records: [],
      occurrence: occurrence([permission('ADD')], { status: 'PLANNED' }),
      today,
    });
    expect(planned[2]).toMatchObject({ state: 'upcoming', action: null });

    const gone = buildRegistrationTimeline({
      tourStatus: TourStatus.OPEN, event, application, records: [], occurrence: null, today,
    });
    expect(gone[2]).toMatchObject({ state: 'closed', action: null });
  });

  it('offers nothing once the tour is no longer OPEN, keeping what was done', () => {
    const result = items([permission('FEE'), permission('ADD'), permission('OUT')], {
      tourStatus: TourStatus.ACTIVE,
    });

    expect(result.map((item) => item.action)).toEqual([null, null, null, null]);
    expect(result.map((item) => item.state)).toEqual(['done', 'closed', 'closed', 'closed']);
    expect(result[1]?.staffHandled).toBe(false);
  });

  it('lets captured inputs be resubmitted but not withdraw twice', () => {
    const records = ['ADD', 'OUT'].map((activityId) => ({
      eventId: 'EVT-REG', occurrenceId: 'O1', activityId, status: 'COMPLETED' as const,
    }));
    const result = items([permission('ADD'), permission('OUT')], { records });

    expect(result[2]).toMatchObject({ state: 'done', action: 'inputs' });
    expect(result[3]).toMatchObject({ state: 'done', action: null });
  });
});

it('allows pre-registration only when the entry activity is eligible, open and self-service', () => {
  expect(canPreRegister(TourStatus.OPEN, event, occurrence([permission('PRE')]))).toBe(true);
  expect(canPreRegister(TourStatus.OPEN, event, occurrence([permission('PRE', { eligible: false })]))).toBe(false);
  expect(canPreRegister(TourStatus.OPEN, event, occurrence([permission('PRE', { windowOpen: false })]))).toBe(false);
  expect(canPreRegister(TourStatus.OPEN, event, occurrence([permission('PRE', { selfServiceAllowed: false })]))).toBe(false);
  expect(canPreRegister(TourStatus.OPEN, event, occurrence([permission('PRE')], { status: 'PLANNED' }))).toBe(false);
  expect(canPreRegister(TourStatus.OPEN, event, null)).toBe(false);
});

it.each(Object.values(TourStatus).filter((status) => status !== TourStatus.OPEN))(
  'does not allow pre-registration on a %s tour',
  (status) => {
    expect(canPreRegister(status, event, occurrence([permission('PRE')]))).toBe(false);
  },
);

it('selects the preferred registration event and its active occurrence', () => {
  const other = { ...event, eventId: 'EVT-OTHER' };
  const tourEvent = { ...event, eventId: 'EVT-TOUR', participantScope: 'TOUR_RIDER' as const };
  const occurrences = [
    occurrence([], { occurrenceId: 'later', status: 'PLANNED', startDate: '2027-01-01' }),
    occurrence([], { occurrenceId: 'now' }),
  ];

  expect(selectRegistrationEvent([tourEvent, other, event], occurrences, [undefined, 'EVT-OTHER'])?.eventId)
    .toBe('EVT-OTHER');
  expect(selectRegistrationEvent([tourEvent, other, event], occurrences, ['EVT-TOUR'])?.eventId).toBe('EVT-REG');
  expect(selectRegistrationEvent([tourEvent], occurrences, [])).toBeNull();
  expect(selectRegistrationOccurrence(occurrences, 'EVT-REG')?.occurrenceId).toBe('now');
});

it('prefers the backend status label', () => {
  expect(getApplicantStatusPresentation('WAIT_LISTED').label).toBe('Wait-listed');
  expect(getApplicantStatusPresentation('CONFIRMED', 'Accepted').label).toBe('Accepted');
});

describe('payment activities in the registration timeline', () => {
  const activity = (activityId: string, extra: object = {}) => ({
    activityId, name: activityId, sequenceNo: 1, ...extra,
  });
  const event = {
    eventId: 'REG',
    eventName: 'Registration',
    participantScope: 'APPLICANT',
    activities: [activity('FEE'), activity('JERSEY', { allowOptOut: true, sequenceNo: 2 })],
  } as never;
  const permission = (activityId: string, extra: object = {}) => ({
    activityId,
    selfServiceAllowed: true,
    windowOpen: true,
    eligible: true,
    payment: { amountPaise: 100000, description: `${activityId} payment` },
    ...extra,
  });
  const occurrence = (extra: object = {}) => ({
    eventId: 'REG',
    occurrenceId: 'O1',
    status: 'ACTIVE' as const,
    activitySelfService: [permission('FEE', extra), permission('JERSEY', extra)],
  });
  const order = (status: string, attempt?: string) => ({
    orderId: 'ord_1',
    occurrenceId: 'O1',
    activityId: 'FEE',
    amountPaise: 120000,
    status,
    displayStatus: status,
    latestAttempt: attempt ? { status: attempt } : null,
  }) as never;
  const record = (activityId: string, extra: object = {}) => ({
    eventId: 'REG', occurrenceId: 'O1', activityId, status: 'COMPLETED' as const, ...extra,
  });
  const build = (extra: Partial<Parameters<typeof buildRegistrationTimeline>[0]> = {}) => (
    buildRegistrationTimeline({
      tourStatus: TourStatus.OPEN,
      event,
      occurrence: occurrence(),
      records: [],
      application: { preRegistrationId: 'PRE1' } as never,
      paymentsEnabled: true,
      today: '2026-12-05',
      ...extra,
    })
  );

  it('offers Pay, and Opt out only where allowed, never Mark complete', () => {
    const [fee, jersey] = build();

    expect(fee).toMatchObject({
      action: null,
      canOptOut: false,
      payment: { amountPaise: 100000, description: 'FEE payment', state: { kind: 'payable', retry: false } },
    });
    expect(jersey).toMatchObject({ action: null, canOptOut: true });
  });

  it('sends the rider to the desk when payments are off, keeping Opt out', () => {
    const [fee, jersey] = build({ paymentsEnabled: false });

    expect(fee!.payment?.state).toEqual({ kind: 'desk' });
    expect(jersey!.canOptOut).toBe(true);
  });

  it('offers Resume while pending', () => {
    const [fee] = build({ orders: [order('IN_PROGRESS', 'PENDING')] });

    expect(fee!.payment).toMatchObject({
      amountPaise: 120000,
      state: { kind: 'pending', canResume: true },
      badge: { orderId: 'ord_1' },
    });
  });

  it.each(['PAYMENT', 'MANUAL'])('is done and Paid for a %s record of a payment', (method) => {
    const [fee] = build({
      records: [record('FEE', { method, paymentOrderId: 'ord_1' })],
      orders: [order('PAID')],
    });

    expect(fee).toMatchObject({ state: 'done', paid: true, canOptOut: false, payment: { state: { kind: 'paid' } } });
    // The Paid label says it; no second badge.
    expect(fee!.payment).not.toHaveProperty('badge');
  });

  it('shows the refund status beside the Paid label', () => {
    const refunded = { ...(order('PAID') as object), displayStatus: 'REFUNDED' } as never;
    const [fee] = build({ records: [record('FEE', { paymentOrderId: 'ord_1' })], orders: [refunded] });

    expect(fee!.payment?.badge).toBe(refunded);
  });

  it('marks an opted-out activity, which is not payable', () => {
    const [, jersey] = build({ records: [record('JERSEY', { status: 'OPTED_OUT' })] });

    expect(jersey).toMatchObject({
      state: 'done', optedOut: true, canOptOut: false, payment: { state: { kind: 'recorded' } },
    });
  });

  it.each([true, false])('is closed once the tour is not open for registration (payments on: %s)', (on) => {
    const [fee, jersey] = build({ tourStatus: TourStatus.ACTIVE, paymentsEnabled: on });

    expect(fee).toMatchObject({ state: 'closed', payment: { state: { kind: 'unavailable', reason: 'closed' } } });
    expect(jersey!.canOptOut).toBe(false);
  });

  it('cannot be paid while not eligible', () => {
    const [fee] = build({ occurrence: occurrence({ eligible: false }) });

    expect(fee).toMatchObject({
      state: 'notEligible',
      payment: { state: { kind: 'unavailable', reason: 'notEligible' } },
    });
  });
});
