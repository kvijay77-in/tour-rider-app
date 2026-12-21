/**
 * Start, resume or retry a payment: create the order or attempt, run the
 * provider's launcher and open Payment status (unless it is the caller).
 *
 * See docs/design/payments.md § Pay flow.
 */

import { getLauncher, type PaymentLauncher } from './integration';
import { ApiError } from '../api/apiClient';
import { createActivityOrder, createAttempt } from '../api/paymentsApi';
import { navigationRef } from '../../navigation/navigationRef';
import { getEventErrorMessage } from '../../utils/eventPresentation';
import { newIdempotencyKey } from '../../utils/idempotency';
import { getServerErrorMessage } from '../../utils/requestErrorPresentation';
import { logger } from '../../utils/logger';
import type { ActivityOrderRequest, ClientOutcome, PaymentOrderSession } from '../../types/payment';

const TAG = 'StartPayment';

/** A new activity payment, or another attempt at an existing order. */
export type PaymentTarget = { tourId: string } & (
  | { activity: ActivityOrderRequest; orderId?: undefined }
  | { orderId: string; activity?: undefined }
);

export type StartPaymentResult =
  | { ok: true; orderId: string; outcome?: ClientOutcome }
  | { ok: false; code?: string; message: string };

const UNAVAILABLE_MESSAGE = 'The payment service is unavailable. Try again later.';
const FAILED_MESSAGE = 'The payment could not be started. Please try again.';
const UPDATE_APP_MESSAGE = 'Please update the app to pay.';

const PAYMENT_ERROR_MESSAGES: Record<string, string> = {
  PAYMENTS_DISABLED: 'Payments are off. Pay at the organizer\'s desk.',
  ALREADY_PAID: 'This is already paid.',
  ORDER_NOT_PAYABLE: 'This payment can no longer be made.',
  PAYMENT_NOT_REQUIRED: 'This activity no longer needs payment.',
  PAYMENT_STATE_CHANGED: 'Your payment is being confirmed. Check its status.',
  PAYMENT_GATEWAY_ERROR: UNAVAILABLE_MESSAGE,
  PAYMENT_PROVIDER_NOT_CONFIGURED: UNAVAILABLE_MESSAGE,
};

/** Request faults that say nothing about the payment or the activity. */
const GENERIC_CODES = new Set([
  'IDEMPOTENCY_KEY_REQUIRED',
  'IDEMPOTENCY_KEY_REUSED',
]);

/**
 * The message for a failed order or attempt. Maps by `errorCode`: after
 * retries `ApiError.message` is only the HTTP status.
 */
export function getPaymentErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return FAILED_MESSAGE;
  const { errorCode, statusCode } = error;
  if (!errorCode) return getServerErrorMessage(error) ?? FAILED_MESSAGE;
  if (errorCode === 'PAYMENT_RATE_LIMITED') {
    const body = error.responseBody as { error?: { details?: { retryAfterSeconds?: number } } } | undefined;
    const seconds = body?.error?.details?.retryAfterSeconds;
    return seconds
      ? `Too many tries. Wait ${seconds} seconds and try again.`
      : 'Too many tries. Wait a while and try again.';
  }
  if (PAYMENT_ERROR_MESSAGES[errorCode]) return PAYMENT_ERROR_MESSAGES[errorCode];
  if (GENERIC_CODES.has(errorCode)) return FAILED_MESSAGE;
  // Eligibility and event errors read as on other activity actions.
  return getEventErrorMessage(errorCode, error.message, statusCode);
}

function openStatus(tourId: string, orderId: string): void {
  if (navigationRef.isReady()) {
    navigationRef.navigate('PaymentStatus', { tourId, orderId });
  }
}

/** Create the order or attempt under one idempotency key for this rider action. */
async function createSession(target: PaymentTarget): Promise<PaymentOrderSession> {
  const key = newIdempotencyKey();
  const response = target.orderId !== undefined
    ? await createAttempt(target.tourId, target.orderId, key)
    : await createActivityOrder(target.tourId, target.activity, key);
  if (!response.success || !response.data) {
    throw new ApiError(response.error?.message ?? 'The payment request failed.', 0, response.error?.code);
  }
  return response.data;
}

export interface StartPaymentOptions {
  merchantDisplayName: string;
  /**
   * False when Payment status itself starts the payment: opening it again
   * would bring it back after the rider has left it.
   */
  opensStatus?: boolean;
}

/** Never rejects. The caller shows the message and refreshes what it displays. */
export async function startPayment(
  target: PaymentTarget,
  { merchantDisplayName, opensStatus = true }: StartPaymentOptions,
): Promise<StartPaymentResult> {
  const showStatus = (orderId: string) => {
    if (opensStatus) openStatus(target.tourId, orderId);
  };
  let created: PaymentOrderSession;
  try {
    created = await createSession(target);
  } catch (error) {
    const code = error instanceof ApiError ? error.errorCode : undefined;
    logger.warn(TAG, `Unable to start the payment (${code ?? 'no code'})`, error);
    // The order's own status says more than a message: paid, or still pending.
    if (target.orderId !== undefined && (code === 'ALREADY_PAID' || code === 'PAYMENT_STATE_CHANGED')) {
      showStatus(target.orderId);
      return { ok: true, orderId: target.orderId };
    }
    return { ok: false, code, message: getPaymentErrorMessage(error) };
  }

  const { order, session } = created;
  let launcher: PaymentLauncher;
  try {
    launcher = getLauncher(session.provider);
  } catch (error) {
    logger.warn(TAG, `No launcher for provider ${session.provider}`, error);
    return { ok: false, code: 'UNSUPPORTED_PROVIDER', message: UPDATE_APP_MESSAGE };
  }

  let outcome: ClientOutcome = 'UNKNOWN';
  try {
    outcome = await launcher.launch(session, {
      tourId: target.tourId,
      orderId: order.orderId,
      title: order.title,
      amountPaise: order.amountPaise,
      merchantDisplayName,
    });
  } catch (error) {
    // The attempt exists; its status decides what happened.
    logger.warn(TAG, `Launcher ${session.provider} failed`, error);
  }
  showStatus(order.orderId);
  return { ok: true, orderId: order.orderId, outcome };
}
