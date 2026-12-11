/** Tour registration (pre-tour applicant) contracts returned by tour-data-api. */

import type { TourStatus } from './tour';

export type ApplicantStatus =
  | 'PRE_REGISTERED'
  | 'CONFIRMED'
  | 'WAIT_LISTED'
  | 'NOT_ACCEPTED'
  | 'TOUR_FEE_PAID'
  | 'REGISTERED'
  | 'WITHDRAWN';

export type ActivityInputValue = string | string[] | boolean;

/** The caller as a participant of an APPLICANT event. */
export interface ParticipantSummary {
  preRegistrationId: string;
  status: ApplicantStatus;
  statusLabel?: string;
  riderId?: string;
}

/** Latest inputs the applicant submitted for one activity. */
export interface SubmittedInputs {
  inputs: Record<string, ActivityInputValue>;
  recordId?: string;
  recordedAt?: string;
}

export interface ApplicantStatusHistoryEntry {
  status: ApplicantStatus;
  at?: string;
  source?: 'RIDER' | 'STAFF' | string;
  eventId?: string;
  activityId?: string;
  decision?: string;
}

/** `GET /v1/tours/{tourId}/applicants/me` */
export interface MyApplication extends ParticipantSummary {
  profileId: string;
  appliedAt?: string;
  /** Keyed by activityId. */
  activityInputs?: Record<string, SubmittedInputs>;
  statusHistory?: ApplicantStatusHistoryEntry[];
}

/** One tour of `GET /v1/tours/registration-open`. */
export interface RegistrationOpenTour {
  tourId: string;
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  status: TourStatus;
  registrationEventId?: string;
}

/** Format of one ID kind, from the tour's locked ID sequence configuration. */
export interface IdKindFormat {
  prefix: string;
  startAt?: number;
  maxValue?: number;
  padLength?: number;
}

export interface IdSequenceConfig {
  PRE_REGISTRATION?: IdKindFormat;
  RIDER?: IdKindFormat;
}
