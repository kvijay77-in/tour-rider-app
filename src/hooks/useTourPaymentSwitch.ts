/**
 * Whether payments are on for given tours. The tour context's tour is known;
 * any other tour is read. Undefined means it could not be read (yet).
 */

import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { usePayments } from './usePayments';
import { useTour } from './useTour';
import { getTourDetails } from '../services/api/tourApi';
import { logger } from '../utils/logger';
import type { Tour } from '../types/tour';

const TAG = 'useTourPaymentSwitch';

async function readTour(tourId: string): Promise<[string, Tour | null]> {
  try {
    const response = await getTourDetails(tourId);
    return [tourId, response.success ? response.data ?? null : null];
  } catch (error) {
    logger.warn(TAG, `Unable to read tour ${tourId}`, error);
    return [tourId, null];
  }
}

export function useTourPaymentSwitch(tourIds: string[]) {
  const { activeTour } = useTour();
  const { paymentsEnabledFor } = usePayments();
  const [tours, setTours] = useState<Record<string, Tour | null>>({});
  // A string, so that a new array of the same tours does not read them again.
  const otherTourIds = [...new Set(tourIds)].filter((id) => id !== activeTour?.tourId).sort().join(',');

  const reload = useCallback(async (): Promise<void> => {
    if (!otherTourIds) return;
    const read = await Promise.all(otherTourIds.split(',').map(readTour));
    setTours((previous) => ({ ...previous, ...Object.fromEntries(read) }));
  }, [otherTourIds]);

  useFocusEffect(useCallback(() => {
    void reload();
  }, [reload]));

  const enabledFor = useCallback((tourId: string): boolean | undefined => {
    if (tourId === activeTour?.tourId) return paymentsEnabledFor(activeTour);
    const tour = tours[tourId];
    return tour ? paymentsEnabledFor(tour) : undefined;
  }, [activeTour, paymentsEnabledFor, tours]);

  return { enabledFor, reload };
}
