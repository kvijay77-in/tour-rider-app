/**
 * Unit tests for src/services/payments/gateway/mock/mockLauncher.ts
 */

import { getLauncher } from '../../../src/services/payments/integration';
import {
  completeMockPayment,
  mockLauncher,
} from '../../../src/services/payments/gateway/mock/mockLauncher';
import type { LaunchContext } from '../../../src/services/payments/integration';
import type { PaymentSession } from '../../../src/types/payment';

jest.mock('../../../src/navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(), navigate: jest.fn() },
}));
jest.mock('../../../src/services/api/paymentsApi', () => ({ simulateMockOutcome: jest.fn() }));
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { navigationRef } = jest.requireMock('../../../src/navigation/navigationRef') as {
  navigationRef: { isReady: jest.Mock; navigate: jest.Mock };
};
const { simulateMockOutcome } = jest.requireMock('../../../src/services/api/paymentsApi') as {
  simulateMockOutcome: jest.Mock;
};

const session: PaymentSession = {
  attemptId: 'att_1',
  provider: 'mock',
  mode: 'MOCK',
  expiresAt: '2026-12-05T10:15:41Z',
  payload: {},
};
const context: LaunchContext = {
  tourId: 'T1',
  orderId: 'ord_1',
  title: 'Tour fee',
  amountPaise: 2500000,
  merchantDisplayName: 'Cycling Tour (Mock)',
};

/** The launch ID the screen was opened with, for the latest launch. */
const openedLaunchId = (): number => navigationRef.navigate.mock.lastCall![1].launchId;

beforeEach(() => {
  jest.clearAllMocks();
  navigationRef.isReady.mockReturnValue(true);
  simulateMockOutcome.mockResolvedValue({ success: true, timestamp: '' });
});

it('is registered for the mock provider', () => {
  expect(getLauncher('mock')).toBe(mockLauncher);
});

it('opens the Mock UPI app with what it has to show', async () => {
  const result = mockLauncher.launch(session, context);

  expect(navigationRef.navigate).toHaveBeenCalledWith('MockUpiApp', {
    launchId: expect.any(Number),
    merchantDisplayName: 'Cycling Tour (Mock)',
    title: 'Tour fee',
    amountPaise: 2500000,
  });
  completeMockPayment(openedLaunchId(), null);
  await result;
});

it.each([
  ['SUCCESS', 'SUCCESS'],
  ['FAILURE', 'FAILURE'],
  ['PENDING', 'PENDING'],
  ['CANCEL', 'CANCELLED'],
  ['TIMEOUT', 'FAILURE'],
] as const)('sends the choice %s and reports %s', async (choice, outcome) => {
  const result = mockLauncher.launch(session, context);
  completeMockPayment(openedLaunchId(), choice);

  await expect(result).resolves.toBe(outcome);
  expect(simulateMockOutcome).toHaveBeenCalledTimes(1);
  expect(simulateMockOutcome).toHaveBeenCalledWith({
    tourId: 'T1',
    orderId: 'ord_1',
    attemptId: 'att_1',
    outcome: choice,
  });
});

it('reports CANCELLED and sends nothing when closed without a choice', async () => {
  const result = mockLauncher.launch(session, context);
  completeMockPayment(openedLaunchId(), null);

  await expect(result).resolves.toBe('CANCELLED');
  expect(simulateMockOutcome).not.toHaveBeenCalled();
});

it('counts only the first answer of a launch', async () => {
  const result = mockLauncher.launch(session, context);
  const launchId = openedLaunchId();
  completeMockPayment(launchId, 'SUCCESS');
  completeMockPayment(launchId, null);

  await expect(result).resolves.toBe('SUCCESS');
  expect(simulateMockOutcome).toHaveBeenCalledTimes(1);
});

it('ends a waiting launch when another starts, and ignores its late answer', async () => {
  const first = mockLauncher.launch(session, context);
  const firstId = openedLaunchId();
  const second = mockLauncher.launch(session, context);
  const secondId = openedLaunchId();

  await expect(first).resolves.toBe('CANCELLED');
  completeMockPayment(firstId, null);
  completeMockPayment(secondId, 'PENDING');

  await expect(second).resolves.toBe('PENDING');
});

it.each([
  ['throws', () => simulateMockOutcome.mockRejectedValue(new Error('offline'))],
  ['fails', () => simulateMockOutcome.mockResolvedValue({ success: false, timestamp: '' })],
])('reports UNKNOWN when sending the choice %s', async (_name, arrange) => {
  arrange();
  const result = mockLauncher.launch(session, context);
  completeMockPayment(openedLaunchId(), 'SUCCESS');

  await expect(result).resolves.toBe('UNKNOWN');
});

it('reports UNKNOWN without opening anything when navigation is not ready', async () => {
  navigationRef.isReady.mockReturnValue(false);

  await expect(mockLauncher.launch(session, context)).resolves.toBe('UNKNOWN');
  expect(navigationRef.navigate).not.toHaveBeenCalled();
});
