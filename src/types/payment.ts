/**
 * Rider-facing payment contracts of the Payments Rider API.
 * Amounts are integers in paise (INR); times are ISO 8601 UTC.
 */

import type { ParticipantScope } from './event';

export type PaymentMode = 'MOCK' | 'SANDBOX' | 'LIVE';
export type PaymentPurpose = 'ACTIVITY' | 'REQUEST';
export type OrderStatus = 'OPEN' | 'IN_PROGRESS' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'REVERSED';
/** Order status, except that a paid order shows its refund state. */
export type DisplayStatus = OrderStatus | 'PARTLY_REFUNDED' | 'REFUNDED';
export type PaymentOrderFlag = 'LATE_COMPLETION' | 'DUPLICATE' | 'OVERPAID';
export type PaymentAttemptChannel = 'UPI_INTENT' | 'OFFLINE';
export type PaymentAttemptStatus =
  | 'INITIATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'EXPIRED'
  | 'UNKNOWN'
  | 'REVERSED';
export type PaymentFailureCode =
  | 'USER_CANCELLED'
  | 'DECLINED'
  | 'INSUFFICIENT_FUNDS'
  | 'TIMEOUT'
  | 'RISK_REJECTED'
  | 'GATEWAY_ERROR'
  | 'UNKNOWN';
export type OfflinePaymentMethod = 'CASH' | 'BANK_TRANSFER';
export type RefundStatus = 'REQUESTED' | 'PENDING' | 'SUCCESS' | 'FAILED';
export type RefundMode = 'GATEWAY' | 'OUTSIDE_GATEWAY';

/**
 * What the launcher saw when the rider returned. A hint only: the server's
 * order status is the result.
 */
export type ClientOutcome = 'SUCCESS' | 'FAILURE' | 'PENDING' | 'CANCELLED' | 'UNKNOWN';

/** Choices of the mock gateway. */
export type MockPaymentOutcome = 'SUCCESS' | 'FAILURE' | 'PENDING' | 'CANCEL' | 'TIMEOUT';

/** Error codes the rider payment endpoints return, beside the event eligibility errors. */
export type PaymentErrorCode =
  | 'IDEMPOTENCY_KEY_REQUIRED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'PAYMENT_ORDER_NOT_FOUND'
  | 'PAYMENTS_DISABLED'
  | 'PAYMENT_NOT_REQUIRED'
  | 'ALREADY_PAID'
  | 'ORDER_NOT_PAYABLE'
  | 'PAYMENT_STATE_CHANGED'
  | 'PAYMENT_RATE_LIMITED'
  | 'PAYMENT_GATEWAY_ERROR'
  | 'PAYMENT_PROVIDER_NOT_CONFIGURED';

export interface PaymentConfig {
  /** Platform switch; a tour also needs `paymentsEnabled`. */
  enabled: boolean;
  mode: PaymentMode;
  merchantDisplayName: string;
}

export interface PaymentAttemptSummary {
  attemptId: string;
  channel: PaymentAttemptChannel;
  status: PaymentAttemptStatus;
  /** `null` for offline payments, as is `mode`. */
  provider: string | null;
  mode: PaymentMode | null;
  utr: string | null;
  maskedVpa: string | null;
  failureCode: PaymentFailureCode | null;
  offlineMethod: OfflinePaymentMethod | null;
  offlineReference: string | null;
  paidOn: string | null;
  createdAt: string;
}

export interface PaymentRefundSummary {
  refundId: string;
  attemptId: string;
  amountPaise: number;
  status: RefundStatus;
  mode: RefundMode;
  createdAt: string;
}

export interface PaymentOrder {
  orderId: string;
  purpose: PaymentPurpose;
  tourId: string;
  participantType: ParticipantScope;
  participantId: string;
  /** The event, occurrence, activity and activity key are `null` for requests. */
  eventId: string | null;
  occurrenceId: string | null;
  activityId: string | null;
  activityKey: string | null;
  title: string;
  notes: string | null;
  amountPaise: number;
  currency: 'INR';
  status: OrderStatus;
  displayStatus: DisplayStatus;
  paidPaise: number;
  refundedPaise: number;
  flags: PaymentOrderFlag[];
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  latestAttempt: PaymentAttemptSummary | null;
  refunds: PaymentRefundSummary[];
  /** Added by the list of payments across tours. */
  tourName?: string;
}

export interface PaymentSession {
  attemptId: string;
  provider: string;
  mode: PaymentMode;
  expiresAt: string;
  /** Provider-specific; passed unchanged to the launcher. */
  payload: Record<string, unknown>;
}

/** Result of creating an order or an attempt. */
export interface PaymentOrderSession {
  order: PaymentOrder;
  session: PaymentSession;
}

/** The activity to pay for; the amount comes from the server. */
export interface ActivityOrderRequest {
  eventId: string;
  occurrenceId: string;
  activityId: string;
}
