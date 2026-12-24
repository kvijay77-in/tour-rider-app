/** Shared loading for the tour registration screens. */

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { ApiError } from '../../services/api/apiClient';
import { getMyApplication } from '../../services/api/applicantApi';
import { getEventBootstrap, getRiderEventProgress } from '../../services/api/eventApi';
import { getTourDetails } from '../../services/api/tourApi';
import { getEventErrorMessage } from '../../utils/eventPresentation';
import { getServerErrorMessage } from '../../utils/requestErrorPresentation';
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
  /** The registration event asked for, when a particular one was opened. */
  requestedEventId?: string;
  /** The event asked for, else the tour's registration event, if one is set up. */
  event: EventDefinition | null;
  occurrence: EventBootstrapOccurrence | null;
  /** The tour's pre-registration event, whichever event was asked for. */
  preRegistrationEvent: EventDefinition | null;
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
  if (error instanceof ApiError && error.errorCode) {
    return getEventErrorMessage(error.errorCode, error.message, error.statusCode);
  }
  return getServerErrorMessage(error) ?? fallback;
}

/** App-side code: the backend hides some tours from riders and answers 404. */
const TOUR_UNAVAILABLE = 'TOUR_UNAVAILABLE';

async function loadTour(tourId: string): Promise<Tour> {
  try {
    return requireData(await getTourDetails(tourId));
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      throw new ApiError('The tour is unavailable.', 404, TOUR_UNAVAILABLE);
    }
    throw error;
  }
}

export async function loadRegistrationContext(
  tourId: string,
  requestedEventId?: string,
): Promise<RegistrationContext> {
  const [tour, bootstrapResponse, application] = await Promise.all([
    loadTour(tourId),
    getEventBootstrap(tourId),
    getMyApplication(tourId),
  ]);
  const bootstrap = requireData(bootstrapResponse);
  const appliedEventId = application?.statusHistory?.find((entry) => entry.eventId)?.eventId;
  const events = bootstrap.events ?? [];
  const occurrences = bootstrap.activeOccurrences ?? [];
  const preRegistrationIds = [appliedEventId, tour.registrationEventId];
  const event = selectRegistrationEvent(events, occurrences, [requestedEventId, ...preRegistrationIds]);
  const preRegistrationEvent = selectRegistrationEvent(events, occurrences, preRegistrationIds);
  const occurrence = selectRegistrationOccurrence(occurrences, event?.eventId);
  const records = application && event
    ? requireData(await getRiderEventProgress(tourId, application.preRegistrationId, event.eventId)).items ?? []
    : [];

  return {
    tour,
    application,
    requestedEventId,
    event,
    occurrence,
    preRegistrationEvent,
    records,
  };
}

/**
 * Heads a screen opened for a particular event with that event's name. Screens
 * opened without one (Join a Tour, Home) keep their own title.
 */
export function useEventTitle(
  navigation: { setOptions: (options: { title: string }) => void },
  requestedEventId?: string,
  eventName?: string,
) {
  useLayoutEffect(() => {
    if (requestedEventId && eventName) navigation.setOptions({ title: `Event - ${eventName}` });
  }, [eventName, navigation, requestedEventId]);
}

/** Loads the registration context on focus; `reload` refreshes it in place. */
export function useRegistrationContext(tourId: string, eventId?: string) {
  const [data, setData] = useState<RegistrationContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError(null);
    try {
      const next = await loadRegistrationContext(tourId, eventId);
      if (requestId === requestIdRef.current) setData(next);
    } catch (loadError) {
      logger.warn(TAG, `Unable to load registration for tour ${tourId}`, loadError);
      if (requestId === requestIdRef.current) {
        // Details shown earlier no longer apply once the tour is hidden.
        if (loadError instanceof ApiError && loadError.errorCode === TOUR_UNAVAILABLE) setData(null);
        setError(registrationErrorMessage(
          loadError,
          'Registration details could not be loaded. Please try again.',
        ));
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [eventId, tourId]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  // Data of another tour or event (params changed) is never shown.
  const current = data?.tour.tourId === tourId && data.requestedEventId === eventId ? data : null;
  return { data: current, loading: loading && !current, refreshing, error, refresh, reload: load };
}
