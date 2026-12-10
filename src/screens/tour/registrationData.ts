/** Shared loading for the tour registration screens. */

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { ApiError } from '../../services/api/apiClient';
import { getMyApplication } from '../../services/api/applicantApi';
import { getEventBootstrap, getRiderEventProgress } from '../../services/api/eventApi';
import { getTourDetails } from '../../services/api/tourApi';
import { getEventErrorMessage } from '../../utils/eventPresentation';
import { logger } from '../../utils/logger';
import {
  selectRegistrationEvent,
  selectRegistrationOccurrence,
} from '../../utils/registrationPresentation';
import type { ApiResponse } from '../../types/api';
import type { EventBootstrapOccurrence, EventDefinition, EventProgressItem } from '../../types/event';
import type { MyApplication } from '../../types/registration';
import type { Tour } from '../../types/tour';

const TAG = 'registrationData';

export interface RegistrationContext {
  tour: Tour;
  /** Null when the rider has not applied. */
  application: MyApplication | null;
  /** The tour's registration event, if one is set up. */
  event: EventDefinition | null;
  occurrence: EventBootstrapOccurrence | null;
  /** The rider's own records of the registration event. */
  records: EventProgressItem[];
}

export function requireData<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === undefined) {
    throw new ApiError(response.error?.message ?? 'The request failed.', 0, response.error?.code);
  }
  return response.data;
}

export function registrationErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.errorCode
    ? getEventErrorMessage(error.errorCode, error.message)
    : fallback;
}

export async function loadRegistrationContext(tourId: string): Promise<RegistrationContext> {
  const [tourResponse, bootstrapResponse, application] = await Promise.all([
    getTourDetails(tourId),
    getEventBootstrap(tourId),
    getMyApplication(tourId),
  ]);
  const tour = requireData(tourResponse);
  const bootstrap = requireData(bootstrapResponse);
  const appliedEventId = application?.statusHistory?.find((entry) => entry.eventId)?.eventId;
  const event = selectRegistrationEvent(
    bootstrap.events ?? [],
    bootstrap.activeOccurrences ?? [],
    [appliedEventId, tour.registrationEventId],
  );
  const occurrence = selectRegistrationOccurrence(bootstrap.activeOccurrences ?? [], event?.eventId);
  const records = application && event
    ? requireData(await getRiderEventProgress(tourId, application.preRegistrationId, event.eventId)).items ?? []
    : [];

  return { tour, application, event, occurrence, records };
}

/** Loads the registration context on focus; `reload` refreshes it in place. */
export function useRegistrationContext(tourId: string) {
  const [data, setData] = useState<RegistrationContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError(null);
    try {
      const next = await loadRegistrationContext(tourId);
      if (requestId === requestIdRef.current) setData(next);
    } catch (loadError) {
      logger.warn(TAG, `Unable to load registration for tour ${tourId}`, loadError);
      if (requestId === requestIdRef.current) {
        setError(registrationErrorMessage(
          loadError,
          'Registration details could not be loaded. Check your connection and try again.',
        ));
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [tourId]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  // Data of another tour (params changed) is never shown.
  const current = data?.tour.tourId === tourId ? data : null;
  return { data: current, loading: loading && !current, refreshing, error, refresh, reload: load };
}
