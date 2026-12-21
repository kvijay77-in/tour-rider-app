import type {
  EventActivity,
  EventOccurrenceStatus,
  EventProgressItem,
} from '../types/event';
import { getFailureMessage } from './requestErrorPresentation';

export interface EventActivityActions {
  canMarkComplete: boolean;
  canOptOut: boolean;
  canCancel: boolean;
}

export function sortEventToursActiveFirst<T extends { tourId: string; name: string }>(
  tours: T[],
  activeTourId?: string,
): T[] {
  return [...tours].sort((left, right) => {
    if (left.tourId === activeTourId) return -1;
    if (right.tourId === activeTourId) return 1;
    return left.name.localeCompare(right.name);
  });
}

export function getEventActivityActions(input: {
  activity: EventActivity;
  occurrenceStatus: EventOccurrenceStatus;
  registrationEnabled: boolean;
  registered: boolean;
  selfServiceAllowed: boolean;
  /** Backend-calculated activity window flag; absent means no restriction. */
  windowOpen?: boolean;
  record?: EventProgressItem;
  /** The activity is completed by paying, so it is never marked complete. */
  paymentRequired?: boolean;
  /** A payment is in progress: opting out is not offered meanwhile. */
  paymentPending?: boolean;
}): EventActivityActions {
  const active = input.occurrenceStatus === 'ACTIVE';
  const participationAllowed = !input.registrationEnabled || input.registered;
  const permitted = active && participationAllowed && input.selfServiceAllowed;
  const hasRecord = input.record !== undefined && input.record.status !== 'PENDING';

  // The window limits new records only; cancelling is not window-bound.
  const canAdd = permitted && input.windowOpen !== false && !hasRecord;

  return {
    canMarkComplete: canAdd && !input.paymentRequired,
    canOptOut: canAdd && input.activity.allowOptOut === true && !input.paymentPending,
    // A record created by a payment cannot be cancelled.
    canCancel: permitted && hasRecord && Boolean(input.record?.recordId) && !input.record?.paymentOrderId,
  };
}

/** Formats a `YYYY-MM-DD` date in local time, so it never shifts by a day. */
export function formatEventDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** One date for single-day windows, otherwise `start – end`. Empty when both are missing. */
export function formatEventDateRange(start?: string, end?: string): string {
  const first = start || end;
  if (!first) return '';
  const last = end || first;
  return first === last ? formatEventDate(first) : `${formatEventDate(first)} – ${formatEventDate(last)}`;
}

/** The badge of a record: how it was made. */
export function getEventRecordLabel(record?: EventProgressItem): 'Paid' | 'Self' | null {
  // Offline payments are recorded as MANUAL, so the order ID decides.
  if (record?.paymentOrderId) return 'Paid';
  return record?.method === 'SELF_SERVICE' ? 'Self' : null;
}

export function getEventActivityStatus(record?: EventProgressItem): string {
  if (!record || record.status === 'PENDING') return 'Pending';
  if (record.status === 'OPTED_OUT') return 'Opted out';
  if (record.status === 'FLAGGED') return 'Needs attention';
  return 'Complete';
}

const EVENT_ERROR_MESSAGES: Record<string, string> = {
  REGISTRATION_CLOSED: 'Registration is closed because this occurrence is no longer planned.',
  REGISTRATION_NOT_ENABLED: 'Registration is not enabled for this event.',
  REGISTRATION_NOT_FOUND: 'You are not registered for this occurrence.',
  RIDER_NOT_REGISTERED_FOR_EVENT: 'Register for this occurrence before participating.',
  OCCURRENCE_NOT_ACTIVE: 'This occurrence is not active, so participation is unavailable.',
  SELF_SERVICE_NOT_ALLOWED: 'Self-service is not available for this activity. Contact the event team.',
  NOT_OWN_RECORD: 'This activity record does not belong to you and cannot be cancelled.',
  PREREQUISITE_NOT_MET: 'Complete the required earlier activity before continuing.',
  DUPLICATE_ACTIVITY_RECORD: 'A record already exists for this activity.',
  ACTIVITY_NOT_FOUND: 'This activity is no longer available.',
  EVENT_NOT_FOUND: 'This event is no longer available.',
  OCCURRENCE_NOT_FOUND: 'This occurrence is no longer available.',
  VARIANT_OPTION_REQUIRED: 'Choose an option before marking this activity complete.',
  INVALID_VARIANT_OPTION: 'That option is no longer available. Refresh and choose again.',
  OPT_OUT_NOT_ALLOWED: 'Opting out is not available for this activity.',
  PAYMENT_REQUIRED: 'This activity is completed by paying. Refresh and pay.',
  PAYMENT_RECORD_NOT_CANCELLABLE: 'A paid record cannot be cancelled.',
  ACTIVITY_WINDOW_CLOSED: 'This activity is not open today.',
  TOUR_NOT_IN_REGISTRATION: 'This tour is not accepting registration activities.',
  TOUR_UNAVAILABLE: 'This tour is currently unavailable. Contact the organizers.',
  ALREADY_APPLIED: 'You have already pre-registered for this tour.',
  PROFILE_NOT_FOUND: 'Your rider profile was not found. Complete your profile and try again.',
  RIDER_NOT_IN_TOUR: 'Your sign-in is not linked to a rider profile.',
  APPLICATION_NOT_FOUND: 'You have not pre-registered for this tour.',
  PARTICIPANT_STATUS_NOT_ELIGIBLE: 'This activity is not available for your current registration status.',
  STAFF_ONLY_ACTIVITY: 'Only the organizers can complete this activity.',
  INVALID_STATUS_TRANSITION: 'This change is not possible from your current registration status.',
  APPLICANT_STATUS_CHANGED: 'Your registration changed in the meantime. Please try again.',
  EFFECT_RECORD_NOT_CANCELLABLE: 'This record changed your registration status and cannot be cancelled.',
  ID_SEQUENCE_EXHAUSTED: 'No more pre-registration IDs are available. Contact the organizers.',
  ID_SEQUENCE_CONFLICT: 'A pre-registration ID could not be issued. Please try again.',
  INVALID_INPUT: 'Some entries are not valid. Check them and try again.',
  PARTICIPANT_REF_NOT_ELIGIBLE: 'That pre-registration ID cannot be selected.',
};

/** Codes whose API message names the offending field or ID. */
const API_MESSAGE_CODES = new Set(['VALIDATION_ERROR', 'INVALID_INPUT', 'PARTICIPANT_REF_NOT_ELIGIBLE']);

const EVENT_FAILED_MESSAGE = 'The event action could not be completed. Please try again.';

export function getEventErrorMessage(code?: string, apiMessage?: string, status?: number): string {
  if (!code) return getFailureMessage(code, status) ?? EVENT_FAILED_MESSAGE;
  if (code === 'VALIDATION_ERROR' && /variantSelected|variantOptions/i.test(apiMessage ?? '')) {
    return 'Choose a valid option before marking this activity complete.';
  }
  if (API_MESSAGE_CODES.has(code) && apiMessage) return apiMessage;
  if (EVENT_ERROR_MESSAGES[code]) return EVENT_ERROR_MESSAGES[code];
  if (code.includes('VARIANT') || code.includes('OPTION')) {
    return 'The selected option is not valid. Refresh the event and try again.';
  }
  return getFailureMessage(code, status) ?? EVENT_FAILED_MESSAGE;
}