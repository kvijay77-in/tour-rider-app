/**
 * Unit tests for the payment hooks: starting a payment, following an order,
 * loading what is due, paging and the per-tour switch.
 */

import React from 'react';
import { Alert } from 'react-native';
import { act, renderAsync } from '@testing-library/react-native';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { useAllPayments } from '../../src/hooks/useAllPayments';
import { loadDueData } from '../../src/hooks/useDueItems';
import { useOrderStatus } from '../../src/hooks/useOrderStatus';
import { useStartPayment } from '../../src/hooks/useStartPayment';
import { useTourPaymentSwitch } from '../../src/hooks/useTourPaymentSwitch';
import { ApiError } from '../../src/services/api/apiClient';

jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});
jest.mock('../../src/config/subscription.config', () => ({
  subscriptionConfig: { organizer: null },
  isSingleSubscriptionMode: () => false,
}));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../../src/hooks/usePayments', () => ({ usePayments: jest.fn() }));
jest.mock('../../src/hooks/useTour', () => ({ useTour: jest.fn() }));
jest.mock('../../src/services/payments/startPayment', () => ({ startPayment: jest.fn() }));
jest.mock('../../src/services/api/paymentsApi', () => ({ getOrder: jest.fn(), listAllPayments: jest.fn() }));
jest.mock('../../src/services/api/eventApi', () => ({
  getEventBootstrap: jest.fn(),
  getRiderEventProgress: jest.fn(),
}));
jest.mock('../../src/services/api/tourApi', () => ({ getTourDetails: jest.fn() }));

const { usePayments } = jest.requireMock('../../src/hooks/usePayments') as { usePayments: jest.Mock };
const { useTour } = jest.requireMock('../../src/hooks/useTour') as { useTour: jest.Mock };
const { startPayment } = jest.requireMock('../../src/services/payments/startPayment') as {
  startPayment: jest.Mock;
};
const api = jest.requireMock('../../src/services/api/paymentsApi') as {
  getOrder: jest.Mock;
  listAllPayments: jest.Mock;
};
const events = jest.requireMock('../../src/services/api/eventApi') as {
  getEventBootstrap: jest.Mock;
  getRiderEventProgress: jest.Mock;
};
const { getTourDetails } = jest.requireMock('../../src/services/api/tourApi') as {
  getTourDetails: jest.Mock;
};

const ok = (data: unknown) => ({ success: true, data, timestamp: '' });
const activeTour = { tourId: 'T1', paymentsEnabled: true };

const payments = {
  config: { merchantDisplayName: 'Mock' },
  refresh: jest.fn(async () => {}),
  refreshTourPayments: jest.fn(async () => {}),
  paymentsEnabledFor: jest.fn((tour: { paymentsEnabled?: boolean } | null) => tour?.paymentsEnabled === true),
};
const tours = { activeTour, loadActiveTour: jest.fn(async () => {}) };

async function renderHook<T>(hook: () => T) {
  const result = {} as { current: T };
  function Probe() {
    result.current = hook();
    return null;
  }
  const screen = await renderAsync(<Probe />);
  return { result, unmount: () => screen.unmountAsync() };
}

beforeEach(() => {
  jest.clearAllMocks();
  usePayments.mockReturnValue(payments);
  useTour.mockReturnValue(tours);
});

describe('useStartPayment', () => {
  const target = { tourId: 'T1', orderId: 'ord_1' };

  it('starts one payment at a time, then refreshes', async () => {
    let finish: (value: unknown) => void = () => {};
    startPayment.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const onChanged = jest.fn();
    const { result } = await renderHook(() => useStartPayment(onChanged));

    let first: Promise<void> = Promise.resolve();
    await act(async () => {
      first = result.current.pay('a', target);
      void result.current.pay('b', target);
    });
    expect(result.current.busyKey).toBe('a');
    await act(async () => {
      finish({ ok: true, orderId: 'ord_1' });
      await first;
    });

    expect(startPayment).toHaveBeenCalledTimes(1);
    expect(startPayment).toHaveBeenCalledWith(target, { merchantDisplayName: 'Mock', opensStatus: true });
    expect(result.current.busyKey).toBeNull();
    expect(payments.refreshTourPayments).toHaveBeenCalledWith('T1');
    expect(onChanged).toHaveBeenCalledWith({ ok: true, orderId: 'ord_1' });
  });

  it('shows the error and refreshes', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    startPayment.mockResolvedValue({ ok: false, code: 'ALREADY_PAID', message: 'This is already paid.' });
    const { result } = await renderHook(() => useStartPayment());

    await act(async () => result.current.pay('a', target));

    expect(alert).toHaveBeenCalledWith('Payment', 'This is already paid.');
    expect(payments.refreshTourPayments).toHaveBeenCalledWith('T1');
    expect(payments.refresh).not.toHaveBeenCalled();
    expect(tours.loadActiveTour).not.toHaveBeenCalled();
  });

  it.each([
    ['T1', 1],
    ['T2', 0],
  ])('reloads the switch, and tour %s if it is the context, when payments are disabled', async (tourId, reloads) => {
    startPayment.mockResolvedValue({ ok: false, code: 'PAYMENTS_DISABLED', message: 'off' });
    const { result } = await renderHook(() => useStartPayment());

    await act(async () => result.current.pay('a', { tourId, orderId: 'ord_1' }));

    expect(payments.refresh).toHaveBeenCalledTimes(1);
    expect(tours.loadActiveTour).toHaveBeenCalledTimes(reloads);
  });
});

describe('useOrderStatus', () => {
  const paid = { orderId: 'ord_1', status: 'PAID', latestAttempt: null };

  it('reads the order without apiClient retries and refreshes payments when it settles', async () => {
    api.getOrder.mockResolvedValue(ok({ order: paid }));
    const { result, unmount } = await renderHook(() => useOrderStatus('T1', 'ord_1'));

    expect(api.getOrder).toHaveBeenCalledWith('T1', 'ord_1', { maxRetries: 0 });
    expect(result.current.order).toEqual(paid);
    expect(payments.refreshTourPayments).toHaveBeenCalledTimes(1);

    // Closing refreshes what is underneath.
    await unmount();
    expect(payments.refreshTourPayments).toHaveBeenCalledTimes(2);
  });

  it('reads again on restart', async () => {
    api.getOrder.mockResolvedValue(ok({ order: paid }));
    const { result } = await renderHook(() => useOrderStatus('T1', 'ord_1'));

    await act(async () => result.current.restart());

    expect(api.getOrder).toHaveBeenCalledTimes(2);
  });

  it('stops polling when closed', async () => {
    jest.useFakeTimers();
    api.getOrder.mockResolvedValue(ok({ order: { orderId: 'ord_1', status: 'IN_PROGRESS', latestAttempt: null } }));
    const { unmount } = await renderHook(() => useOrderStatus('T1', 'ord_1'));

    await unmount();
    await jest.advanceTimersByTimeAsync(60_000);

    expect(api.getOrder).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('reports an order that cannot be found', async () => {
    api.getOrder.mockRejectedValue(new ApiError('gone', 404, 'PAYMENT_ORDER_NOT_FOUND'));
    const { result } = await renderHook(() => useOrderStatus('T1', 'ord_1'));

    expect(result.current.unavailable).toBe(true);
    expect(result.current.order).toBeNull();
  });
});

describe('loadDueData', () => {
  const occurrence = (payment: boolean) => ({
    occurrenceId: 'O1',
    participant: { preRegistrationId: 'PRE1' },
    activitySelfService: [{ activityId: 'FEE', ...(payment ? { payment: { amountPaise: 1 } } : {}) }],
  });

  it('reads the records under the Rider ID and the pre-registration ID', async () => {
    events.getEventBootstrap.mockResolvedValue(ok({ events: [], activeOccurrences: [occurrence(true)] }));
    events.getRiderEventProgress.mockImplementation(async (_tourId: string, id: string) => ok({ items: [{ id }] }));

    const data = await loadDueData('T1', 'R1');

    expect(events.getRiderEventProgress.mock.calls).toEqual([['T1', 'R1'], ['T1', 'PRE1']]);
    expect(data.progress).toEqual([{ id: 'R1' }, { id: 'PRE1' }]);
  });

  it('reads no records when nothing has to be paid', async () => {
    events.getEventBootstrap.mockResolvedValue(ok({ events: [], activeOccurrences: [occurrence(false)] }));

    await expect(loadDueData('T1', 'R1')).resolves.toMatchObject({ progress: [] });
    expect(events.getRiderEventProgress).not.toHaveBeenCalled();
  });

  it('throws when the records cannot be read, so that nothing opted out looks due', async () => {
    events.getEventBootstrap.mockResolvedValue(ok({ events: [], activeOccurrences: [occurrence(true)] }));
    events.getRiderEventProgress.mockResolvedValue({ success: false, timestamp: '' });

    await expect(loadDueData('T1', 'R1')).rejects.toThrow(ApiError);
  });
});

describe('useAllPayments', () => {
  const page = (ids: string[], nextToken: string | null) => ok({
    orders: ids.map((orderId) => ({ orderId })), nextToken,
  });

  it('loads further pages on request and keeps the length on reload', async () => {
    const twenty = Array.from({ length: 20 }, (_, index) => `a${index}`);
    api.listAllPayments
      .mockResolvedValueOnce(page(twenty, 'next'))
      .mockResolvedValueOnce(page(['b'], null))
      .mockResolvedValue(page(['c'], null));
    const { result } = await renderHook(() => useAllPayments(true));
    expect(result.current.hasMore).toBe(true);

    await act(async () => result.current.loadMore());
    expect(api.listAllPayments).toHaveBeenLastCalledWith({ limit: 20, nextToken: 'next' });
    expect(result.current.orders).toHaveLength(21);
    expect(result.current.hasMore).toBe(false);

    await act(async () => result.current.reload());
    expect(api.listAllPayments).toHaveBeenLastCalledWith({ limit: 21 });
  });

  it('does nothing until it is wanted', async () => {
    await renderHook(() => useAllPayments(false));

    expect(api.listAllPayments).not.toHaveBeenCalled();
  });
});

describe('useTourPaymentSwitch', () => {
  it('uses the tour context as known and reads other tours; unreadable is unknown', async () => {
    getTourDetails.mockImplementation(async (tourId: string) => {
      if (tourId === 'HIDDEN') throw new ApiError('gone', 404);
      return ok({ tourId, paymentsEnabled: tourId === 'ON' });
    });

    const { result } = await renderHook(() => useTourPaymentSwitch(['T1', 'ON', 'OFF', 'HIDDEN', 'ON']));

    expect(getTourDetails.mock.calls.map(([id]) => id)).toEqual(['HIDDEN', 'OFF', 'ON']);
    expect(['T1', 'ON', 'OFF', 'HIDDEN'].map(result.current.enabledFor)).toEqual([true, true, false, undefined]);
  });
});
