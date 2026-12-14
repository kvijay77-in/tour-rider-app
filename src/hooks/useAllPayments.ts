/** The rider's payments across tours, a page at a time. */

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { listAllPayments } from '../services/api/paymentsApi';
import { logger } from '../utils/logger';
import type { PaymentOrder } from '../types/payment';

const TAG = 'useAllPayments';
export const PAGE_SIZE = 20;
/** The most the API returns in one page. */
const MAX_PAGE_SIZE = 100;

export function useAllPayments(enabled: boolean) {
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const countRef = useRef(0);
  countRef.current = orders.length;

  const load = useCallback(async (token?: string): Promise<void> => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    try {
      // A reload asks for as much as is shown, so that the list keeps its length.
      const limit = token ? PAGE_SIZE : Math.min(Math.max(PAGE_SIZE, countRef.current), MAX_PAGE_SIZE);
      const response = await listAllPayments(token ? { limit, nextToken: token } : { limit });
      if (requestId !== requestIdRef.current) return;
      if (!response.success || !response.data) throw new Error(response.error?.message);
      const page = response.data;
      setOrders((previous) => (token ? [...previous, ...page.orders] : page.orders));
      setNextToken(page.nextToken);
      setError(null);
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      logger.warn(TAG, 'Unable to load payments across tours', loadError);
      setError('Payments could not be loaded. Pull to try again.');
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  const reload = useCallback(async (): Promise<void> => {
    if (enabled) await load();
  }, [enabled, load]);

  const loadMore = useCallback(async (): Promise<void> => {
    if (enabled && nextToken && !loading) await load(nextToken);
  }, [enabled, load, loading, nextToken]);

  useFocusEffect(useCallback(() => {
    void reload();
  }, [reload]));

  return { orders, hasMore: nextToken !== null, loading, error, reload, loadMore };
}
