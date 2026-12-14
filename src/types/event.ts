/** Rider-facing event contracts returned by tour-data-api. */

import type { ActivityInputValue, ApplicantStatus, ParticipantSummary } from './registration';

export type EventType = 'SINGLE' | 'REPEATING';
export type EventOccurrenceStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type EventActivityOutcome = 'COMPLETED' | 'OPTED_OUT';
/** `APPLICANT` events belong to the pre-tour registration journey. */
export type ParticipantScope = 'TOUR_RIDER' | 'APPLICANT';
export type ActivityEffect =
  | 'NONE'
  | 'CAPTURE_INPUT'
  | 'CREATE_PARTICIPANT'
  | 'SET_STATUS'
  | 'WITHDRAW_PARTICIPANT'
  | 'ALLOCATE_RIDER_ID';
export type ActivityInputType = 'TEXT' | 'SELECT' | 'MULTI_SELECT' | 'BOOLEAN' | 'PARTICIPANT_REF';

export interface ActivityInputField {
  key: string;
  label: string;
  type: ActivityInputType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  refAllowedStatuses?: ApplicantStatus[];
  maxLength?: number;
}

export interface ActivityDecisionOption {
  value: string;
  label: string;
  targetStatus: ApplicantStatus;
}

export interface EventVariantOption {
  value: string;
  label?: string;
}

export interface EventActivity {
  activityId: string;
  name: string;
  sequenceNo: number;
  enabled?: boolean;
  mandatory?: boolean;
  allowOptOut?: boolean;
  selfServiceAllowed?: boolean;
  prerequisiteActivityIds?: string[];
  variantOptions?: Array<string | EventVariantOption>;
  notes?: string;
  effect?: ActivityEffect;
  decisionOptions?: ActivityDecisionOption[];
  eligibleStatuses?: ApplicantStatus[];
  inputFields?: ActivityInputField[];
  opensOn?: string;
  closesOn?: string;
  notifyOnRecordRuleId?: string;
}

export interface EventDefinition {
  eventId: string;
  eventName: string;
  eventType: EventType;
  location: string;
  sequenceEnforced: boolean;
  registrationEnabled: boolean;
  selfServiceAllowed?: boolean;
  activities: EventActivity[];
  participantScope?: ParticipantScope;
  startDate?: string;
  endDate?: string;
}

export interface EventOccurrence {
  eventId: string;
  occurrenceId: string;
  date: string;
  seq: number;
  status: EventOccurrenceStatus;
  startDate?: string;
  endDate?: string;
}

export interface EventActivityPayment {
  amountPaise: number;
  description: string;
}

export interface EventBootstrapActivityPermission {
  activityId: string;
  selfServiceAllowed: boolean;
  opensOn?: string;
  closesOn?: string;
  windowOpen?: boolean;
  /** Option values still offered, keyed by input field key. */
  enabledInputOptions?: Record<string, string[]>;
  /** APPLICANT events only: whether the caller's status may record the activity. */
  eligible?: boolean;
  /** Present when the activity is completed by paying. */
  payment?: EventActivityPayment;
}

export interface EventBootstrapOccurrence {
  eventId: string;
  occurrenceId: string;
  status?: EventOccurrenceStatus;
  startDate?: string;
  endDate?: string;
  registered?: boolean;
  /** APPLICANT events only; `null` before pre-registration. */
  participant?: ParticipantSummary | null;
  activitySelfService?: EventBootstrapActivityPermission[];
}

export interface EventBootstrap {
  events: EventDefinition[];
  activeOccurrences: EventBootstrapOccurrence[];
}

export interface EventProgressItem {
  eventId: string;
  occurrenceId: string;
  activityId: string;
  recordId?: string;
  status: EventActivityOutcome | 'FLAGGED' | 'PENDING';
  /** `PAYMENT` for a record created by an online payment; offline payments use `MANUAL`. */
  method?: string;
  timestamp?: string;
  /** Present on records created by a payment, online or offline. */
  paymentOrderId?: string;
}

export interface EventProgressRegistration {
  eventId: string;
  occurrenceId: string;
  registrationEnabled: boolean;
  registered: boolean;
}

export interface RiderEventProgress {
  items: EventProgressItem[];
  registrations: EventProgressRegistration[];
}

export interface SelfEventRecordRequest {
  activityId: string;
  timestamp?: string;
  outcome?: EventActivityOutcome;
  variantSelected?: string;
  inputs?: Record<string, ActivityInputValue>;
}

export interface EventActivityRecord extends EventProgressItem {
  riderId: string;
  timestamp: string;
  method: string;
  outcome: EventActivityOutcome;
  activityName?: string;
  /** APPLICANT events: the pre-registration ID and the updated application. */
  participantId?: string;
  participant?: ParticipantSummary;
}