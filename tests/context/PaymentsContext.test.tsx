/**
 * Unit tests for src/context/PaymentsContext.tsx
 */

import React from 'react';
import { act, renderAsync } from '@testing-library/react-native';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { PaymentsProvider, usePayments } from '../../src/context/PaymentsContext';
import type { Tour } from '../../src/types/tour';

jest.mock('../../src/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/context/RiderContext', () => ({ useRider: jest.fn() }));
jest.mock('../../src/context/TourContext', () => ({ useTour: jest.fn() }));
jest.mock('../../src/services/api/apiClient', () => ({ getApiBaseUrl: jest.fn() }));
jest.mock('../../src/services/api/paymentsApi', () => ({
  getPaymentConfig: jest.fn(),
  listAllPayments: jest.fn(),
  listTourPayments: jest.fn(),
}));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { useAuth } = jest.requireMock('../../src/context/AuthContext') as { useAuth: jest.Mock };
const { useRider } = jest.requireMock('../../src/context/RiderContext') as { useRider: jest.Mock };
const { useTour } = jest.requireMock('../../src/context/TourContext') as { useTour: jest.Mock };
const { getApiBaseUrl } = jest.requireMock('../../src/services/api/apiClient') as {
  getApiBaseUrl: jest.Mock;
};
const api = jest.requireMock('../../src/services/api/paymentsApi') as {
  getPaymentConfig: jest.Mock;
  listAllPayments: jest.Mock;
  listTourPayments: jest.Mock;
};
const { logger } = jest.requireMock('../../src/utils/logger') as { logger: { warn: jest.Mock } };

const CONFIG = { enabled: true, mode: 'MOCK', merchantDisplayName: 'Mock' };
const tour = (tourId: string, paymentsEnabled = true) => ({ tourId, paymentsEnabled }) as Tour;
const ok = (data: unknown) => ({ success: true, data, timestamp: '' });
const order = (orderId: string) => ({ orderId });

let payments: ReturnType<typeof usePayments>;

function Probe() {
  payments = usePayments();
  return null;
}

function signIn(profileId: string | null) {
  useAuth.mockReturnValue({ user: profileId ? { profileId } : null });
  useRider.mockReturnValue({ hasProfile: Boolean(profileId) });
}

function setTour(activeTour: Tour | null, hasResolvedTourContext = true) {
  useTour.mockReturnValue({ activeTour, hasResolvedTourContext });
}

const tree = () => (
  <PaymentsProvider>
    <Probe />
  </PaymentsProvider>
);

async function renderProvider() {
  const screen = await renderAsync(tree());
  return {
    rerender: () => screen.rerenderAsync(tree()),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  getApiBaseUrl.mockReturnValue('https://pay.example.com');
  api.getPaymentConfig.mockResolvedValue(ok(CONFIG));
  api.listAllPayments.mockResolvedValue(ok({ orders: [], nextToken: null }));
  api.listTourPayments.mockImplementation(async (tourId: string) => ok({ orders: [order(`${tourId}-order`)] }));
  signIn('P1');
  setTour(tour('T1'));
});

describe('loading', () => {
  it('loads the config, history check and tour orders after sign-in', async () => {
    await renderProvider();

    expect(api.getPaymentConfig).toHaveBeenCalledTimes(1);
    expect(api.listAllPayments).toHaveBeenCalledTimes(1);
    expect(api.listAllPayments).toHaveBeenCalledWith({ limit: 1 });
    expect(api.listTourPayments).toHaveBeenCalledTimes(1);
    expect(api.listTourPayments).toHaveBeenCalledWith('T1');
    expect(payments.config).toEqual(CONFIG);
    expect(payments.tourPayments).toEqual([order('T1-order')]);
  });

  it('waits for the tour context, then loads once', async () => {
    setTour(null, false);
    const screen = await renderProvider();
    expect(api.getPaymentConfig).not.toHaveBeenCalled();

    setTour(tour('T1'));
    await screen.rerender();

    expect(api.getPaymentConfig).toHaveBeenCalledTimes(1);
    expect(api.listTourPayments).toHaveBeenCalledTimes(1);
  });

  it('loads the config and history without a tour context', async () => {
    setTour(null);
    await renderProvider();

    expect(api.getPaymentConfig).toHaveBeenCalled();
    expect(api.listAllPayments).toHaveBeenCalled();
    expect(api.listTourPayments).not.toHaveBeenCalled();
    expect(payments.tourPayments).toEqual([]);
  });

  it('reloads everything on refresh (pull-to-refresh)', async () => {
    await renderProvider();
    jest.clearAllMocks();

    await act(async () => payments.refresh());

    expect(api.getPaymentConfig).toHaveBeenCalledTimes(1);
    expect(api.listAllPayments).toHaveBeenCalledTimes(1);
    expect(api.listTourPayments).toHaveBeenCalledWith('T1');
  });

  it('does not reload when the same tour is reloaded', async () => {
    const screen = await renderProvider();
    jest.clearAllMocks();

    setTour(tour('T1'));
    await screen.rerender();

    expect(api.getPaymentConfig).not.toHaveBeenCalled();
    expect(api.listTourPayments).not.toHaveBeenCalled();
  });

  it('clears the orders of the previous tour on a tour switch and loads the new ones', async () => {
    const screen = await renderProvider();
    let resolveOrders: (value: unknown) => void = () => {};
    api.listTourPayments.mockReturnValueOnce(new Promise((resolve) => { resolveOrders = resolve; }));

    setTour(tour('T2'));
    await screen.rerender();

    expect(api.getPaymentConfig).toHaveBeenCalledTimes(2);
    expect(api.listTourPayments).toHaveBeenLastCalledWith('T2');
    expect(payments.tourPayments).toEqual([]);
    expect(payments.ordersFor('T1')).toEqual([]);

    await act(async () => resolveOrders(ok({ orders: [order('T2-order')] })));

    expect(payments.tourPayments).toEqual([order('T2-order')]);
  });
});

describe('the switch', () => {
  it('needs the URL, the platform switch and the tour switch', async () => {
    await renderProvider();

    expect(payments.isConfigured).toBe(true);
    expect(payments.paymentsEnabledFor(tour('T1'))).toBe(true);
    expect(payments.paymentsEnabledFor(tour('T1', false))).toBe(false);
    expect(payments.paymentsEnabledFor({ tourId: 'T1' } as Tour)).toBe(false);
    expect(payments.paymentsEnabledFor(null)).toBe(false);
  });

  it('is off when the platform switch is off', async () => {
    api.getPaymentConfig.mockResolvedValue(ok({ ...CONFIG, enabled: false }));
    await renderProvider();

    expect(payments.paymentsEnabledFor(tour('T1'))).toBe(false);
  });

  it.each([
    ['throws', () => api.getPaymentConfig.mockRejectedValue(new Error('offline'))],
    ['fails', () => api.getPaymentConfig.mockResolvedValue({ success: false, timestamp: '' })],
  ])('is off and logs when the config request %s', async (_name, arrange) => {
    arrange();
    await renderProvider();

    expect(payments.config).toBeNull();
    expect(payments.paymentsEnabledFor(tour('T1'))).toBe(false);
    expect(logger.warn).toHaveBeenCalled();
  });

  it('is off and calls nothing without a payments URL', async () => {
    getApiBaseUrl.mockReturnValue('');
    await renderProvider();
    await act(async () => {
      await payments.refresh();
      await payments.refreshTourPayments('T1');
    });

    expect(getApiBaseUrl).toHaveBeenCalledWith('payments');
    expect(payments.isConfigured).toBe(false);
    expect(payments.paymentsEnabledFor(tour('T1'))).toBe(false);
    expect(payments.hasHistory).toBe(false);
    expect(api.getPaymentConfig).not.toHaveBeenCalled();
    expect(api.listAllPayments).not.toHaveBeenCalled();
    expect(api.listTourPayments).not.toHaveBeenCalled();
  });
});

describe('history and orders', () => {
  it.each([
    ['an order', { orders: [order('o1')], nextToken: null }, true],
    ['a next page', { orders: [], nextToken: 'n' }, true],
    ['neither', { orders: [], nextToken: null }, false],
  ])('sets hasHistory from %s', async (_name, data, expected) => {
    api.listAllPayments.mockResolvedValue(ok(data));
    await renderProvider();

    expect(payments.hasHistory).toBe(expected);
  });

  it('reloads the tour orders and history after a payment', async () => {
    await renderProvider();
    api.listTourPayments.mockResolvedValue(ok({ orders: [order('paid')] }));
    api.listAllPayments.mockResolvedValue(ok({ orders: [order('paid')], nextToken: null }));

    await act(async () => payments.refreshTourPayments('T1'));

    expect(payments.tourPayments).toEqual([order('paid')]);
    expect(payments.hasHistory).toBe(true);
    expect(api.getPaymentConfig).toHaveBeenCalledTimes(1);
  });

  it('loads orders for a tour that is not the tour context', async () => {
    await renderProvider();

    await act(async () => payments.refreshTourPayments('T9'));

    expect(payments.ordersFor('T9')).toEqual([order('T9-order')]);
    expect(payments.tourPayments).toEqual([order('T1-order')]);
  });

  it('keeps the loaded orders when a reload fails', async () => {
    await renderProvider();
    api.listTourPayments.mockRejectedValue(new Error('offline'));

    await act(async () => payments.refreshTourPayments('T1'));

    expect(payments.tourPayments).toEqual([order('T1-order')]);
  });
});

describe('sign-out', () => {
  it('clears the state and ignores responses still in flight', async () => {
    api.listAllPayments.mockResolvedValue(ok({ orders: [order('o1')], nextToken: null }));
    const screen = await renderProvider();
    let resolveOrders: (value: unknown) => void = () => {};
    api.listTourPayments.mockReturnValueOnce(new Promise((resolve) => { resolveOrders = resolve; }));
    let pending: Promise<void> = Promise.resolve();
    await act(async () => { pending = payments.refreshTourPayments('T1'); });

    signIn(null);
    setTour(null, false);
    await screen.rerender();
    await act(async () => {
      resolveOrders(ok({ orders: [order('late')] }));
      await pending;
    });

    expect(payments.config).toBeNull();
    expect(payments.hasHistory).toBe(false);
    expect(payments.ordersFor('T1')).toEqual([]);
  });
});
