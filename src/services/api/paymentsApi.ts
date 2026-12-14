/**
 * Rider payment API calls (Payments Rider API).
 * Errors are thrown as `ApiError`, with the backend code in `errorCode`.
 *
 * See docs/design/payments.md § API adapter.
 */

import { apiClient } from './apiClient';
import { logger } from '../../utils/logger';
import type { ApiResponse } from '../../types/api';
import type {
  ActivityOrderRequest,
  MockPaymentOutcome,
  PaymentConfig,
  PaymentOrder,
  PaymentOrderSession,
} from '../../types/payment';

const TAG = 'PaymentsApi';
const PAYMENTS = { api: 'payments' } as const;

function encode(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Request options for a create call. The one retry sends the same key; more
 * would keep the rider waiting before a rate limit or gateway error shows.
 */
function withIdempotencyKey(idempotencyKey: string) {
  return { ...PAYMENTS, maxRetries: 1, headers: { 'Idempotency-Key': idempotencyKey } };
}

export async function getPaymentConfig(): Promise<ApiResponse<PaymentConfig>> {
  logger.debug(TAG, 'Fetching payment config');
  return apiClient.get<PaymentConfig>('/v1/payments/config', PAYMENTS);
}

/**
 * Create the order for a payment activity. `idempotencyKey` identifies one
 * rider action (see `newIdempotencyKey`).
 */
export async function createActivityOrder(
  tourId: string,
  activity: ActivityOrderRequest,
  idempotencyKey: string,
): Promise<ApiResponse<PaymentOrderSession>> {
  logger.info(TAG, `Creating payment order for activity ${activity.activityId}`);
  return apiClient.post<PaymentOrderSession>(
    `/v1/tours/${encode(tourId)}/payments/orders`,
    activity,
    withIdempotencyKey(idempotencyKey),
  );
}

/** Resume or retry: create an attempt, or get the still-pending one back. */
export async function createAttempt(
  tourId: string,
  orderId: string,
  idempotencyKey: string,
): Promise<ApiResponse<PaymentOrderSession>> {
  logger.info(TAG, `Creating payment attempt for order ${orderId}`);
  return apiClient.post<PaymentOrderSession>(
    `/v1/tours/${encode(tourId)}/payments/orders/${encode(orderId)}/attempts`,
    undefined,
    withIdempotencyKey(idempotencyKey),
  );
}

export async function getOrder(
  tourId: string,
  orderId: string,
  options: { maxRetries?: number } = {},
): Promise<ApiResponse<{ order: PaymentOrder }>> {
  logger.debug(TAG, `Fetching payment order ${orderId}`);
  return apiClient.get<{ order: PaymentOrder }>(
    `/v1/tours/${encode(tourId)}/payments/orders/${encode(orderId)}`,
    { ...PAYMENTS, ...options },
  );
}

/** The rider's activity and request orders for one tour, newest first. */
export async function listTourPayments(
  tourId: string,
): Promise<ApiResponse<{ orders: PaymentOrder[] }>> {
  logger.debug(TAG, `Fetching payments for tour ${tourId}`);
  return apiClient.get<{ orders: PaymentOrder[] }>(
    `/v1/tours/${encode(tourId)}/payments/me`,
    PAYMENTS,
  );
}

/** One page of the rider's payments across tours; `nextToken` is `null` on the last page. */
export async function listAllPayments(
  page: { limit?: number; nextToken?: string } = {},
): Promise<ApiResponse<{ orders: PaymentOrder[]; nextToken: string | null }>> {
  logger.debug(TAG, 'Fetching payments across tours');
  const params: Record<string, string> = {};
  if (page.limit !== undefined) params.limit = String(page.limit);
  if (page.nextToken) params.nextToken = page.nextToken;
  return apiClient.get<{ orders: PaymentOrder[]; nextToken: string | null }>('/v1/payments/me', {
    ...PAYMENTS,
    params,
  });
}

/** Mock gateway only: tell the backend how the mock payment ended. */
export async function simulateMockOutcome(request: {
  tourId: string;
  orderId: string;
  attemptId: string;
  outcome: MockPaymentOutcome;
}): Promise<ApiResponse<{ attemptId: string; outcome: MockPaymentOutcome }>> {
  logger.info(TAG, `Simulating mock outcome ${request.outcome} for order ${request.orderId}`);
  return apiClient.post<{ attemptId: string; outcome: MockPaymentOutcome }>(
    '/v1/payments/mock/simulate',
    request,
    PAYMENTS,
  );
}
