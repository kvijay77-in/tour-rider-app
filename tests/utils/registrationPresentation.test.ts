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
      event,
      application,
      records: [],
      occurrence: occurrence([permission('ADD')], { status: 'PLANNED' }),
      today,
    });
    expect(planned[2]).toMatchObject({ state: 'upcoming', action: null });

    const gone = buildRegistrationTimeline({ event, application, records: [], occurrence: null, today });
    expect(gone[2]).toMatchObject({ state: 'closed', action: null });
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
  expect(canPreRegister(event, occurrence([permission('PRE')]))).toBe(true);
  expect(canPreRegister(event, occurrence([permission('PRE', { eligible: false })]))).toBe(false);
  expect(canPreRegister(event, occurrence([permission('PRE', { windowOpen: false })]))).toBe(false);
  expect(canPreRegister(event, occurrence([permission('PRE', { selfServiceAllowed: false })]))).toBe(false);
  expect(canPreRegister(event, occurrence([permission('PRE')], { status: 'PLANNED' }))).toBe(false);
  expect(canPreRegister(event, null)).toBe(false);
});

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
