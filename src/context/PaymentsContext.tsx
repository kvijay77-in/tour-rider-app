/**
 * Payments Context — the payments switch and the rider's payment state.
 *
 * Depends on AuthContext, RiderContext and TourContext. Loads the payment
 * config, the history check and the tour context's orders after sign-in, on a
 * tour context change and on `refresh` (pull-to-refresh).
 *
 * Without a payments base URL nothing is called and payments are off. Loads
 * never throw: a config failure means off, other failures keep what was loaded.
 * Payment data is held in memory only and dropped on sign-out.
 *
 * See docs/design/payments.md § PaymentsContext.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from './AuthContext';
import { useRider } from './RiderContext';
import { useTour } from './TourContext';
import { getApiBaseUrl } from '../services/api/apiClient';
import { getPaymentConfig, listAllPayments, listTourPayments } from '../services/api/paymentsApi';
import { logger } from '../utils/logger';
import type { PaymentConfig, PaymentOrder } from '../types/payment';
import type { Tour } from '../types/tour';

const TAG = 'PaymentsContext';
const NO_ORDERS: PaymentOrder[] = [];

interface PaymentsContextValue {
  /** Platform payment config; null until loaded, when unavailable or when not configured */
  config: PaymentConfig | null;
  /** A payments base URL exists for the active backend */
  isConfigured: boolean;
  /** Whether online payments can be made for a tour */
  paymentsEnabledFor: (tour: Tour | null | undefined) => boolean;
  /** The rider has at least one payment order, on any tour */
  hasHistory: boolean;
  /** The rider's orders for the tour context, newest first */
  tourPayments: PaymentOrder[];
  /** The rider's loaded orders for any tour (see `refreshTourPayments`) */
  ordersFor: (tourId: string) => PaymentOrder[];
  /** Load a tour's orders and the history check; call after a payment. Never rejects. */
  refreshTourPayments: (tourId: string) => Promise<void>;
  /** Reload the config, the history check and the tour context's orders. Never rejects. */
  refresh: () => Promise<void>;
}

const PaymentsContext = createContext<PaymentsContextValue>({
  config: null,
  isConfigured: false,
  paymentsEnabledFor: () => false,
  hasHistory: false,
  tourPayments: NO_ORDERS,
  ordersFor: () => NO_ORDERS,
  refreshTourPayments: async () => {},
  refresh: async () => {},
});

export function PaymentsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { hasProfile } = useRider();
  const { activeTour, hasResolvedTourContext } = useTour();
  const riderId = user?.profileId && hasProfile ? user.profileId : null;
  const tourId = activeTour?.tourId ?? null;
  const isConfigured = Boolean(getApiBaseUrl('payments'));

  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [hasHistory, setHasHistory] = useState(false);
  const [ordersByTour, setOrdersByTour] = useState<Record<string, PaymentOrder[]>>({});

  const riderRef = useRef(riderId);
  riderRef.current = riderId;
  const tourIdRef = useRef(tourId);
  tourIdRef.current = tourId;
  /** Latest request per resource; older or signed-out responses are ignored. */
  const latestRef = useRef(new Map<string, number>());
  const requestCountRef = useRef(0);

  /** Start a request; the returned check tells whether its result still applies. */
  const beginRequest = useCallback((resource: string): (() => boolean) => {
    const requestId = ++requestCountRef.current;
    latestRef.current.set(resource, requestId);
    return () => latestRef.current.get(resource) === requestId;
  }, []);

  /** False when signed out or payments are not configured: make no payment calls. */
  const canLoad = useCallback(
    (): boolean => Boolean(riderRef.current && getApiBaseUrl('payments')),
    [],
  );

  const loadConfig = useCallback(async (): Promise<void> => {
    if (!canLoad()) return;
    const isLatest = beginRequest('config');
    try {
      const response = await getPaymentConfig();
      if (!isLatest()) return;
      if (!response.success) {
        logger.warn(TAG, response.error?.message ?? 'Payment config unavailable — payments are off');
      }
      setConfig(response.success ? response.data ?? null : null);
    } catch (error) {
      if (!isLatest()) return;
      logger.warn(TAG, 'Payment config unavailable — payments are off', error);
      setConfig(null);
    }
  }, [beginRequest, canLoad]);

  const loadHistory = useCallback(async (): Promise<void> => {
    if (!canLoad()) return;
    const isLatest = beginRequest('history');
    try {
      const response = await listAllPayments({ limit: 1 });
      if (!isLatest()) return;
      if (!response.success || !response.data) {
        logger.warn(TAG, response.error?.message ?? 'Unable to check the payment history');
        return;
      }
      setHasHistory(response.data.orders.length > 0 || Boolean(response.data.nextToken));
    } catch (error) {
      logger.warn(TAG, 'Unable to check the payment history', error);
    }
  }, [beginRequest, canLoad]);

  const loadTourOrders = useCallback(async (forTourId: string): Promise<void> => {
    if (!canLoad()) return;
    const isLatest = beginRequest(`orders:${forTourId}`);
    try {
      const response = await listTourPayments(forTourId);
      if (!isLatest()) return;
      if (!response.success || !response.data) {
        logger.warn(TAG, response.error?.message ?? `Unable to load payments for tour ${forTourId}`);
        return;
      }
      const { orders } = response.data;
      setOrdersByTour((previous) => ({ ...previous, [forTourId]: orders }));
    } catch (error) {
      logger.warn(TAG, `Unable to load payments for tour ${forTourId}`, error);
    }
  }, [beginRequest, canLoad]);

  const refreshTourPayments = useCallback(async (forTourId: string): Promise<void> => {
    await Promise.all([loadTourOrders(forTourId), loadHistory()]);
  }, [loadHistory, loadTourOrders]);

  const refresh = useCallback(async (): Promise<void> => {
    const currentTourId = tourIdRef.current;
    await Promise.all([
      loadConfig(),
      loadHistory(),
      currentTourId ? loadTourOrders(currentTourId) : Promise.resolve(),
    ]);
  }, [loadConfig, loadHistory, loadTourOrders]);

  // Sign-out or another rider: drop everything, including requests in flight.
  useEffect(() => {
    latestRef.current.clear();
    setConfig(null);
    setHasHistory(false);
    setOrdersByTour({});
  }, [riderId]);

  // After sign-in (once the tour context is known) and on every context change.
  useEffect(() => {
    if (!riderId || !hasResolvedTourContext) return;
    setOrdersByTour({});
    void refresh();
  }, [hasResolvedTourContext, refresh, riderId, tourId]);

  const ordersFor = useCallback(
    (forTourId: string): PaymentOrder[] => ordersByTour[forTourId] ?? NO_ORDERS,
    [ordersByTour],
  );

  const paymentsEnabledFor = useCallback(
    (tour: Tour | null | undefined): boolean =>
      isConfigured && config?.enabled === true && tour?.paymentsEnabled === true,
    [config, isConfigured],
  );

  const tourPayments = tourId ? ordersFor(tourId) : NO_ORDERS;

  const value = useMemo<PaymentsContextValue>(() => ({
    config,
    isConfigured,
    paymentsEnabledFor,
    hasHistory,
    tourPayments,
    ordersFor,
    refreshTourPayments,
    refresh,
  }), [config, hasHistory, isConfigured, ordersFor, paymentsEnabledFor, refresh, refreshTourPayments, tourPayments]);

  return <PaymentsContext.Provider value={value}>{children}</PaymentsContext.Provider>;
}

export function usePayments(): PaymentsContextValue {
  return useContext(PaymentsContext);
}
