/**
 * Unit tests for src/services/api/paymentsApi.ts, through the real apiClient.
 */

import {
  ApiError,
  setApiBaseUrl,
  setAuthTokenProvider,
} from '../../src/services/api/apiClient';
import {
  createActivityOrder,
  createAttempt,
  getOrder,
  getPaymentConfig,
  listAllPayments,
  listTourPayments,
  simulateMockOutcome,
} from '../../src/services/api/paymentsApi';

jest.mock('../../src/config/subscription.config', () => ({
  subscriptionConfig: { organizer: null },
  isSingleSubscriptionMode: () => false,
}));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockFetch = jest.fn();
(global as unknown as { fetch: typeof fetch }).fetch = mockFetch;

const PAY = 'https://pay.example.com';
const KEY = '6b1f0c2e-8a4d-4f7b-9c3a-2d5e7f901a23';

/** The single request made: URL, method, headers and parsed body. */
function request() {
  expect(mockFetch).toHaveBeenCalledTimes(1);
  const [url, options] = mockFetch.mock.calls[0];
  return {
    url,
    method: options.method,
    headers: options.headers,
    body: options.body === undefined ? undefined : JSON.parse(options.body),
  };
}

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ success: true, data: {}, timestamp: '' }),
  });
  setApiBaseUrl('https://api.example.com');
  setApiBaseUrl(PAY, 'payments');
  setAuthTokenProvider(async () => 'rider-jwt');
});

it.each([
  ['getPaymentConfig', () => getPaymentConfig(), '/v1/payments/config'],
  ['getOrder', () => getOrder('TOUR/1', 'ord#1'), '/v1/tours/TOUR%2F1/payments/orders/ord%231'],
  ['listTourPayments', () => listTourPayments('TOUR/1'), '/v1/tours/TOUR%2F1/payments/me'],
  ['listAllPayments', () => listAllPayments(), '/v1/payments/me'],
  [
    'listAllPayments (paged)',
    () => listAllPayments({ limit: 1, nextToken: 'a=b' }),
    '/v1/payments/me?limit=1&nextToken=a%3Db',
  ],
])('%s reads from the Payments API with the rider token', async (_name, call, path) => {
  await call();

  const sent = request();
  expect(sent.url).toBe(`${PAY}${path}`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.Authorization).toBe('Bearer rider-jwt');
  expect(sent.headers).not.toHaveProperty('Idempotency-Key');
});

it('creates an activity order with the idempotency key and no amount', async () => {
  const activity = { eventId: 'E1', occurrenceId: 'E1#2026-12-01#1', activityId: 'A1' };

  await createActivityOrder('T1', activity, KEY);

  const sent = request();
  expect(sent.url).toBe(`${PAY}/v1/tours/T1/payments/orders`);
  expect(sent.method).toBe('POST');
  expect(sent.headers['Idempotency-Key']).toBe(KEY);
  expect(sent.body).toEqual(activity);
});

it('creates an attempt with the idempotency key and no body', async () => {
  await createAttempt('T1', 'ord_1', KEY);

  const sent = request();
  expect(sent.url).toBe(`${PAY}/v1/tours/T1/payments/orders/ord_1/attempts`);
  expect(sent.method).toBe('POST');
  expect(sent.headers['Idempotency-Key']).toBe(KEY);
  expect(sent.body).toBeUndefined();
});

it('sends the mock outcome', async () => {
  const body = { tourId: 'T1', orderId: 'ord_1', attemptId: 'att_1', outcome: 'SUCCESS' as const };

  await simulateMockOutcome(body);

  const sent = request();
  expect(sent.url).toBe(`${PAY}/v1/payments/mock/simulate`);
  expect(sent.method).toBe('POST');
  expect(sent.body).toEqual(body);
});

it('throws ApiError with the backend status and payment code', async () => {
  mockFetch.mockResolvedValue({
    ok: false,
    status: 409,
    json: async () => ({
      success: false,
      error: { code: 'ALREADY_PAID', message: 'Already paid' },
      timestamp: '',
    }),
  });

  const error = await createAttempt('T1', 'ord_1', KEY).catch((e: unknown) => e);

  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ statusCode: 409, errorCode: 'ALREADY_PAID', message: 'Already paid' });
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

it.each([
  ['a network error', () => mockFetch.mockRejectedValue(new TypeError('Network request failed')), 'NETWORK_ERROR'],
  ['a gateway error', () => mockFetch.mockResolvedValue({
    ok: false,
    status: 502,
    json: async () => ({ success: false, error: { code: 'PAYMENT_GATEWAY_ERROR', message: 'x' } }),
  }), 'PAYMENT_GATEWAY_ERROR'],
])('creates with one retry, under the same key, on %s', async (_name, arrange, code) => {
  jest.useFakeTimers();
  arrange();

  const result = createAttempt('T1', 'ord_1', KEY).catch((e: unknown) => e);
  await jest.advanceTimersByTimeAsync(60_000);

  await expect(result).resolves.toMatchObject({ errorCode: code });
  expect(mockFetch.mock.calls.map(([, options]) => options.headers['Idempotency-Key'])).toEqual([KEY, KEY]);
  jest.useRealTimers();
});

