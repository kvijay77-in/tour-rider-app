import {
  formatEventDate,
  formatEventDateRange,
  getEventActivityActions,
  getEventActivityStatus,
  getEventErrorMessage,
  getEventRecordLabel,
  sortEventToursActiveFirst,
} from '../../src/utils/eventPresentation';
import type { EventActivity } from '../../src/types/event';

const activity: EventActivity = { activityId: 'A1', name: 'Check bag', sequenceNo: 1, allowOptOut: true };

describe('getEventActivityActions', () => {
  const base = {
    activity,
    occurrenceStatus: 'ACTIVE' as const,
    registrationEnabled: true,
    registered: true,
    selfServiceAllowed: true,
  };

  it('offers complete and opt-out only for an active, registered, permitted activity', () => {
    expect(getEventActivityActions(base)).toEqual({ canMarkComplete: true, canOptOut: true, canCancel: false });
    expect(getEventActivityActions({ ...base, occurrenceStatus: 'PLANNED' })).toEqual({
      canMarkComplete: false, canOptOut: false, canCancel: false,
    });
    expect(getEventActivityActions({ ...base, registered: false })).toEqual({
      canMarkComplete: false, canOptOut: false, canCancel: false,
    });
    expect(getEventActivityActions({ ...base, selfServiceAllowed: false })).toEqual({
      canMarkComplete: false, canOptOut: false, canCancel: false,
    });
  });

  it('allows participation without registration when the event disables registration', () => {
    expect(getEventActivityActions({ ...base, registrationEnabled: false, registered: false }).canMarkComplete).toBe(true);
  });

  it('allows cancel for an existing own progress record only when self-service remains allowed', () => {
    const record = { eventId: 'E1', occurrenceId: 'O1', activityId: 'A1', recordId: 'R1', status: 'COMPLETED' as const };
    expect(getEventActivityActions({ ...base, record })).toEqual({
      canMarkComplete: false, canOptOut: false, canCancel: true,
    });
    expect(getEventActivityActions({ ...base, record: { ...record, recordId: undefined } }).canCancel).toBe(false);
  });
});

it('presents activity status and maps event API errors', () => {
  expect(getEventActivityStatus()).toBe('Pending');
  expect(getEventActivityStatus({ eventId: 'E1', occurrenceId: 'O1', activityId: 'A1', status: 'OPTED_OUT' })).toBe('Opted out');
  expect(getEventErrorMessage('REGISTRATION_CLOSED')).toContain('no longer planned');
  expect(getEventErrorMessage('PREREQUISITE_NOT_MET')).toContain('earlier activity');
  expect(getEventErrorMessage('VALIDATION_ERROR', 'variantSelected is required and must match variantOptions')).toContain('Choose a valid option');
  expect(getEventErrorMessage('DUPLICATE_ACTIVITY_RECORD')).toContain('already exists');
});

it.each([
  'REGISTRATION_CLOSED',
  'REGISTRATION_NOT_ENABLED',
  'REGISTRATION_NOT_FOUND',
  'RIDER_NOT_REGISTERED_FOR_EVENT',
  'OCCURRENCE_NOT_ACTIVE',
  'SELF_SERVICE_NOT_ALLOWED',
  'NOT_OWN_RECORD',
])('maps %s to a clear message', (code) => {
  expect(getEventErrorMessage(code)).not.toContain('could not be completed');
});

it('lists the active tour first and sorts the remaining tours by name', () => {
  const tours = [
    { tourId: 'T2', name: 'Zeta' },
    { tourId: 'T3', name: 'Alpha' },
    { tourId: 'T1', name: 'Current' },
  ];
  expect(sortEventToursActiveFirst(tours, 'T1').map((tour) => tour.tourId)).toEqual(['T1', 'T3', 'T2']);
});

it('does not offer new records outside the activity window, but still allows cancel', () => {
  const base = {
    activity,
    occurrenceStatus: 'ACTIVE' as const,
    registrationEnabled: false,
    registered: false,
    selfServiceAllowed: true,
    windowOpen: false,
  };
  const record = { eventId: 'E1', occurrenceId: 'O1', activityId: 'A1', recordId: 'R1', status: 'COMPLETED' as const };

  expect(getEventActivityActions(base)).toEqual({ canMarkComplete: false, canOptOut: false, canCancel: false });
  expect(getEventActivityActions({ ...base, record }).canCancel).toBe(true);
});

it('formats single-day and multi-day occurrence windows', () => {
  expect(formatEventDateRange('2026-12-01', '2026-12-01')).toBe(formatEventDate('2026-12-01'));
  expect(formatEventDateRange('2026-12-01')).toBe(formatEventDate('2026-12-01'));
  expect(formatEventDateRange('2026-12-01', '2026-12-05'))
    .toBe(`${formatEventDate('2026-12-01')} – ${formatEventDate('2026-12-05')}`);
  expect(formatEventDateRange()).toBe('');
});

it.each([
  'ACTIVITY_WINDOW_CLOSED',
  'TOUR_NOT_IN_REGISTRATION',
  'ALREADY_APPLIED',
  'APPLICATION_NOT_FOUND',
  'PARTICIPANT_STATUS_NOT_ELIGIBLE',
  'STAFF_ONLY_ACTIVITY',
  'APPLICANT_STATUS_CHANGED',
  'ID_SEQUENCE_EXHAUSTED',
  'INVALID_INPUT',
  'PARTICIPANT_REF_NOT_ELIGIBLE',
])('maps registration error %s', (code) => {
  expect(getEventErrorMessage(code)).not.toContain('could not be completed');
});

it('uses the API message when it names the field or ID', () => {
  expect(getEventErrorMessage('PARTICIPANT_REF_NOT_ELIGIBLE', 'P27 is not eligible')).toBe('P27 is not eligible');
});

describe('payment activities', () => {
  const activity = { activityId: 'FEE', name: 'Fee', sequenceNo: 1, allowOptOut: true };
  const open = {
    activity,
    occurrenceStatus: 'ACTIVE' as const,
    registrationEnabled: false,
    registered: false,
    selfServiceAllowed: true,
    paymentRequired: true,
  };
  const paidRecord = (method: string) => ({
    eventId: 'E', occurrenceId: 'O', activityId: 'FEE', recordId: 'r1',
    status: 'COMPLETED' as const, method, paymentOrderId: 'ord_1',
  });

  it('never offers Mark complete, and keeps Opt out', () => {
    expect(getEventActivityActions(open))
      .toEqual({ canMarkComplete: false, canOptOut: true, canCancel: false });
  });

  it('offers no Opt out while a payment is pending', () => {
    expect(getEventActivityActions({ ...open, paymentPending: true }).canOptOut).toBe(false);
  });

  it.each(['PAYMENT', 'MANUAL'])('shows Paid and no Cancel for a %s record of a payment', (method) => {
    const record = paidRecord(method);

    expect(getEventActivityActions({ ...open, record }).canCancel).toBe(false);
    expect(getEventRecordLabel(record)).toBe('Paid');
  });

  it('keeps Cancel for an opt-out, and Self for self-service records', () => {
    const optedOut = { ...paidRecord('SELF_SERVICE'), status: 'OPTED_OUT' as const, paymentOrderId: undefined };

    expect(getEventActivityActions({ ...open, record: optedOut }).canCancel).toBe(true);
    expect(getEventRecordLabel(optedOut)).toBe('Self');
    expect(getEventRecordLabel({ ...optedOut, method: 'MANUAL' })).toBeNull();
    expect(getEventRecordLabel(undefined)).toBeNull();
  });

  it('explains the payment errors of the event API', () => {
    expect(getEventErrorMessage('PAYMENT_REQUIRED')).toBe('This activity is completed by paying. Refresh and pay.');
    expect(getEventErrorMessage('PAYMENT_RECORD_NOT_CANCELLABLE')).toBe('A paid record cannot be cancelled.');
  });
});
