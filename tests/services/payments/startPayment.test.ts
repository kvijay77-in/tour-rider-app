/**
 * Unit tests for src/services/payments/startPayment.ts
 * (retries with the same key are covered with the real apiClient in paymentsApi.test.ts).
 */

import { startPayment, getPaymentErrorMessage } from '../../../src/services/payments/startPayment';
import { ApiError } from '../../../src/services/api/apiClient';
import { getEventErrorMessage } from '../../../src/utils/eventPresentation';

jest.mock('../../../src/config/subscription.config', () => ({
  subscriptionConfig: { organizer: null },
  isSingleSubscriptionMode: () => false,
}));
jest.mock('../../../src/services/api/paymentsApi', () => ({
  createActivityOrder: jest.fn(),
  createAttempt: jest.fn(),
}));
jest.mock('../../../src/services/payments/integration', () => ({ getLauncher: jest.fn() }));
jest.mock('../../../src/navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(() => true), navigate: jest.fn() },
}));
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const api = jest.requireMock('../../../src/services/api/paymentsApi') as {
  createActivityOrder: jest.Mock;
  createAttempt: jest.Mock;
};
const { getLauncher } = jest.requireMock('../../../src/services/payments/integration') as {
  getLauncher: jest.Mock;
};
const { navigationRef } = jest.requireMock('../../../src/navigation/navigationRef') as {
  navigationRef: { navigate: jest.Mock };
};

const UUID = /^[0-9a-f-]{36}$/;
const activity = { eventId: 'E1', occurrenceId: 'O1', activityId: 'FEE' };
const order = { orderId: 'ord_1', title: 'Tour fee', amountPaise: 2500000 };
const session = { attemptId: 'att_1', provider: 'mock' };
const created = { success: true, data: { order, session }, timestamp: '' };
const launch = jest.fn();
const options = { merchantDisplayName: 'Mock' };

beforeEach(() => {
  jest.clearAllMocks();
  api.createActivityOrder.mockResolvedValue(created);
  api.createAttempt.mockResolvedValue(created);
  launch.mockResolvedValue('SUCCESS');
  getLauncher.mockReturnValue({ provider: 'mock', launch });
});

it('creates the order, runs the launcher and opens Payment status', async () => {
  const result = await startPayment({ tourId: 'T1', activity }, options);

  expect(result).toEqual({ ok: true, orderId: 'ord_1', outcome: 'SUCCESS' });
  expect(api.createActivityOrder).toHaveBeenCalledWith('T1', activity, expect.stringMatching(UUID));
  expect(getLauncher).toHaveBeenCalledWith('mock');
  expect(launch).toHaveBeenCalledWith(session, {
    tourId: 'T1',
    orderId: 'ord_1',
    title: 'Tour fee',
    amountPaise: 2500000,
    merchantDisplayName: 'Mock',
  });
  expect(navigationRef.navigate).toHaveBeenCalledWith('PaymentStatus', { tourId: 'T1', orderId: 'ord_1' });
});

// Resume and Retry: the API answers 200 with the pending session or 201 with a
// new one; the body is the same, so both run the launcher.
it('creates an attempt for an existing order', async () => {
  const result = await startPayment({ tourId: 'T1', orderId: 'ord_1' }, options);

  expect(result.ok).toBe(true);
  expect(api.createAttempt).toHaveBeenCalledWith('T1', 'ord_1', expect.stringMatching(UUID));
  expect(api.createActivityOrder).not.toHaveBeenCalled();
  expect(launch).toHaveBeenCalledTimes(1);
});

it('uses a new idempotency key for each rider action', async () => {
  await startPayment({ tourId: 'T1', activity }, options);
  await startPayment({ tourId: 'T1', activity }, options);

  const [first, second] = api.createActivityOrder.mock.calls.map((call) => call[2]);
  expect(first).not.toBe(second);
});

it('opens the status even when the launcher fails', async () => {
  launch.mockRejectedValue(new Error('no UPI app'));

  await expect(startPayment({ tourId: 'T1', activity }, options))
    .resolves.toEqual({ ok: true, orderId: 'ord_1', outcome: 'UNKNOWN' });
  expect(navigationRef.navigate).toHaveBeenCalled();
});

it('does not open Payment status again when that screen started the payment', async () => {
  const fromStatus = { ...options, opensStatus: false };
  await startPayment({ tourId: 'T1', orderId: 'ord_1' }, fromStatus);
  api.createAttempt.mockRejectedValue(new ApiError('conflict', 409, 'ALREADY_PAID'));
  await startPayment({ tourId: 'T1', orderId: 'ord_1' }, fromStatus);

  expect(launch).toHaveBeenCalledTimes(1);
  expect(navigationRef.navigate).not.toHaveBeenCalled();
});

it('asks to update the app for an unknown provider', async () => {
  getLauncher.mockImplementation(() => { throw new Error('unsupported'); });

  await expect(startPayment({ tourId: 'T1', activity }, options)).resolves.toEqual({
    ok: false, code: 'UNSUPPORTED_PROVIDER', message: 'Please update the app to pay.',
  });
  expect(navigationRef.navigate).not.toHaveBeenCalled();
});

it.each(['ALREADY_PAID', 'PAYMENT_STATE_CHANGED'])(
  'shows the order on %s for an existing order',
  async (code) => {
    api.createAttempt.mockRejectedValue(new ApiError('conflict', 409, code));

    await expect(startPayment({ tourId: 'T1', orderId: 'ord_1' }, options))
      .resolves.toEqual({ ok: true, orderId: 'ord_1' });
    expect(navigationRef.navigate).toHaveBeenCalledWith('PaymentStatus', { tourId: 'T1', orderId: 'ord_1' });
    expect(launch).not.toHaveBeenCalled();
  },
);

it('reports a failed creation without launching', async () => {
  api.createActivityOrder.mockRejectedValue(new ApiError('HTTP 502', 502, 'PAYMENT_GATEWAY_ERROR'));

  await expect(startPayment({ tourId: 'T1', activity }, options)).resolves.toEqual({
    ok: false,
    code: 'PAYMENT_GATEWAY_ERROR',
    message: 'The payment service is unavailable. Try again later.',
  });
  expect(launch).not.toHaveBeenCalled();
  expect(navigationRef.navigate).not.toHaveBeenCalled();
});

it('treats an unsuccessful envelope as an error', async () => {
  api.createActivityOrder.mockResolvedValue({
    success: false, error: { code: 'PAYMENTS_DISABLED', message: 'off' }, timestamp: '',
  });

  await expect(startPayment({ tourId: 'T1', activity }, options))
    .resolves.toMatchObject({ ok: false, code: 'PAYMENTS_DISABLED' });
});

describe('error messages', () => {
  const message = (code: string, body?: unknown) => (
    getPaymentErrorMessage(new ApiError('HTTP 409', 409, code, body))
  );

  it.each([
    ['PAYMENTS_DISABLED', 'Payments are off. Pay at the organizer\'s desk.'],
    ['ALREADY_PAID', 'This is already paid.'],
    ['ORDER_NOT_PAYABLE', 'This payment can no longer be made.'],
    ['PAYMENT_NOT_REQUIRED', 'This activity no longer needs payment.'],
    ['PAYMENT_STATE_CHANGED', 'Your payment is being confirmed. Check its status.'],
    ['PAYMENT_GATEWAY_ERROR', 'The payment service is unavailable. Try again later.'],
    ['PAYMENT_PROVIDER_NOT_CONFIGURED', 'The payment service is unavailable. Try again later.'],
    ['NETWORK_ERROR', 'The server could not be reached. Check your connection and try again.'],
    ['INTERNAL_ERROR', 'Something went wrong on our side. Try again later, and contact the organizers if it continues.'],
  ])('%s', (code, expected) => {
    expect(message(code)).toBe(expected);
  });

  it('says how long to wait when rate limited', () => {
    expect(message('PAYMENT_RATE_LIMITED', { error: { details: { retryAfterSeconds: 90 } } }))
      .toBe('Too many tries. Wait 90 seconds and try again.');
    expect(message('PAYMENT_RATE_LIMITED')).toBe('Too many tries. Wait a while and try again.');
  });

  it('reads eligibility errors as other activity actions do', () => {
    expect(message('ACTIVITY_WINDOW_CLOSED')).toBe(getEventErrorMessage('ACTIVITY_WINDOW_CLOSED'));
    expect(message('PREREQUISITE_NOT_MET')).toBe(getEventErrorMessage('PREREQUISITE_NOT_MET'));
  });

  it('handles errors that are not from the API', () => {
    expect(getPaymentErrorMessage(new Error('boom')))
      .toBe('The payment could not be started. Please try again.');
  });
});
