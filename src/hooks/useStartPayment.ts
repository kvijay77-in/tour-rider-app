/** Run `startPayment` for a screen: one payment at a time, errors shown, state refreshed. */

import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { usePayments } from './usePayments';
import { useTour } from './useTour';
import { startPayment, type PaymentTarget, type StartPaymentResult } from '../services/payments/startPayment';

export function useStartPayment(
  onChanged?: (result: StartPaymentResult) => void,
  { opensStatus = true }: { opensStatus?: boolean } = {},
) {
  const { config, refresh, refreshTourPayments } = usePayments();
  const { activeTour, loadActiveTour } = useTour();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const busyRef = useRef(false);

  const pay = useCallback(async (key: string, target: PaymentTarget): Promise<void> => {
    // A ref, so that a second tap before the next render is ignored.
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(key);
    try {
      const result = await startPayment(target, {
        merchantDisplayName: config?.merchantDisplayName ?? '',
        opensStatus,
      });
      if (!result.ok) {
        Alert.alert('Payment', result.message);
        // The switch that was on is off now. The tour's own flag arrives with
        // the tour, so reload that too; `onChanged` reloads other tours.
        if (result.code === 'PAYMENTS_DISABLED') {
          void refresh();
          if (target.tourId === activeTour?.tourId) void loadActiveTour();
        }
      }
      void refreshTourPayments(target.tourId);
      onChanged?.(result);
    } finally {
      busyRef.current = false;
      setBusyKey(null);
    }
  }, [activeTour?.tourId, config?.merchantDisplayName, loadActiveTour, onChanged, opensStatus, refresh, refreshTourPayments]);

  return { pay, busyKey };
}
