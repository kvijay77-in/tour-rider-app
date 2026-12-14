/** What is due for the tour context. Reloads when the using screen gains focus. */

import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { usePayments } from './usePayments';
import { useTour } from './useTour';
import { ApiError } from '../services/api/apiClient';
import { getEventBootstrap, getRiderEventProgress } from '../services/api/eventApi';
import { logger } from '../utils/logger';
import { dueItems, type DueItem } from '../utils/paymentPresentation';
import type { ApiResponse } from '../types/api';
import type { EventBootstrap, EventProgressItem } from '../types/event';

const TAG = 'useDueItems';

function requireData<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === undefined) {
    throw new ApiError(response.error?.message ?? 'The request failed.', 0, response.error?.code);
  }
  return response.data;
}

export interface DueData {
  tourId: string;
  /** Unfiltered: registration (APPLICANT) events hold the tour fee and add-ons. */
  bootstrap: EventBootstrap;
  progress: EventProgressItem[];
}

/** The bootstrap and, when anything has to be paid, the rider's records. Throws on failure. */
export async function loadDueData(tourId: string, riderId?: string): Promise<DueData> {
  const bootstrap = requireData(await getEventBootstrap(tourId));
  const occurrences = bootstrap.activeOccurrences ?? [];
  const hasPayments = occurrences.some(
    (occurrence) => occurrence.activitySelfService?.some((activity) => activity.payment),
  );
  if (!hasPayments) return { tourId, bootstrap, progress: [] };

  const applicantId = occurrences.find((occurrence) => occurrence.participant)?.participant?.preRegistrationId;
  const participantIds = [riderId, applicantId].filter((id): id is string => Boolean(id));
  const responses = await Promise.all(participantIds.map((id) => getRiderEventProgress(tourId, id)));
  return { tourId, bootstrap, progress: responses.flatMap((response) => requireData(response).items ?? []) };
}

export function useDueItems() {
  const { activeTour, enrollment } = useTour();
  const { isConfigured, tourPayments, paymentsEnabledFor } = usePayments();
  const tourId = activeTour?.tourId;
  const riderId = enrollment?.riderId;
  const [data, setData] = useState<DueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    const requestId = ++requestIdRef.current;
    if (!tourId || !isConfigured) return;
    try {
      const next = await loadDueData(tourId, riderId);
      if (requestId !== requestIdRef.current) return;
      setData(next);
      setError(null);
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      logger.warn(TAG, `Unable to load what is due for tour ${tourId}`, loadError);
      setError('Unpaid activities could not be loaded. Pull to try again.');
    }
  }, [isConfigured, riderId, tourId]);

  useFocusEffect(useCallback(() => {
    void reload();
  }, [reload]));

  const paymentsEnabled = paymentsEnabledFor(activeTour);
  const items = useMemo<DueItem[]>(() => (tourId
    ? dueItems({
      tourId,
      // Data of the previous tour is never used.
      bootstrap: data?.tourId === tourId ? data.bootstrap : null,
      progress: data?.tourId === tourId ? data.progress : [],
      orders: tourPayments,
      paymentsEnabled,
      isRider: Boolean(riderId),
    })
    : []), [data, paymentsEnabled, riderId, tourId, tourPayments]);

  return { items, error, reload };
}
