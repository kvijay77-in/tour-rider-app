/**
 * Follow one order while the screen is focused: polls after it opens, when the
 * app returns to the foreground and after `restart` (once a launcher resolved).
 */

import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { usePayments } from './usePayments';
import { ApiError } from '../services/api/apiClient';
import { getOrder } from '../services/api/paymentsApi';
import { logger } from '../utils/logger';
import { startPolling } from '../utils/paymentPolling';
import { isOrderSettled } from '../utils/paymentPresentation';
import type { PaymentOrder } from '../types/payment';

const TAG = 'useOrderStatus';

async function readOrder(tourId: string, orderId: string): Promise<PaymentOrder> {
  // Polling is the retry, so that one slow read does not stretch the schedule.
  const response = await getOrder(tourId, orderId, { maxRetries: 0 });
  if (!response.success || !response.data) {
    throw new ApiError(response.error?.message ?? 'The order request failed.', 0, response.error?.code);
  }
  return response.data.order;
}

export function useOrderStatus(tourId: string, orderId: string) {
  const { refreshTourPayments } = usePayments();
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [run, setRun] = useState(0);

  const restart = useCallback(() => setRun((previous) => previous + 1), []);

  useFocusEffect(useCallback(() => {
    logger.debug(TAG, `Following order ${orderId} (run ${run})`);
    setTimedOut(false);
    setUnavailable(false);
    const stop = startPolling<PaymentOrder>({
      read: () => readOrder(tourId, orderId),
      isSettled: isOrderSettled,
      onValue: (next) => {
        setOrder(next);
        if (isOrderSettled(next)) void refreshTourPayments(tourId);
      },
      onError: (error) => {
        logger.warn(TAG, `Unable to read order ${orderId}`, error);
        const gone = error instanceof ApiError && (error.statusCode === 403 || error.statusCode === 404);
        if (gone) setUnavailable(true);
        return gone;
      },
      onTimeout: () => setTimedOut(true),
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') restart();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, [orderId, refreshTourPayments, restart, run, tourId]));

  // On close, the screen underneath must show the latest state.
  useEffect(() => () => {
    void refreshTourPayments(tourId);
  }, [refreshTourPayments, tourId]);

  return { order: order?.orderId === orderId ? order : null, timedOut, unavailable, restart };
}
