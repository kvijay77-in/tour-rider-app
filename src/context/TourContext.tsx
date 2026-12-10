/**
 * Tour Context — manages the rider's tour context.
 *
 * Depends on AuthContext — loads the active tours once authenticated.
 * The backend may report several ACTIVE tours; exactly one of them is the
 * "tour context" the whole app works with (exposed as `activeTour`).
 *
 * The tour context is resolved on every load (see `resolveTourContext`):
 * 1. One active tour      → that tour.
 * 2. Several active tours → the tour picked in this sign-in session, else the
 *    rider's default tour on this device, else the rider must pick one
 *    (`needsTourSelection`).
 * A default tour that is no longer active is forgotten.
 *
 * See docs/design/architecture.md § Tour context.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

import { useAuth } from './AuthContext';
import { useRider } from './RiderContext';
import { getTourRides } from '../services/api/rideApi';
import {
  getActiveTours,
  getProfileTourParticipations,
  getTourRiderByProfile,
} from '../services/api/tourApi';
import {
  cacheActiveTourSnapshot,
  clearActiveTourCache,
  resolveTodaysRide,
  type ActiveTourSnapshot,
} from '../services/activeTourStore';
import {
  clearDefaultTourId,
  getDefaultTourId,
  getSessionTourId,
  setDefaultTourId,
  setSessionTourId,
} from '../services/tourContextPreferenceStore';
import { logger } from '../utils/logger';
import type { Ride } from '../types/ride';
import type { Tour, TourRider } from '../types/tour';
import { TourRiderStatus } from '../types/tour';

const TAG = 'TourContext';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SelectTourContextOptions {
  /** Remember this tour as the rider's default on this device. */
  setAsDefault?: boolean;
}

interface TourContextValue {
  /** The tour context: the tour the app works with, or null */
  activeTour: Tour | null;
  /** The rider's enrollment record for the tour context */
  enrollment: TourRider | null;
  /** Locally cached rides for the tour context */
  activeRides: Ride[];
  /** Today's ride derived from the locally cached rides */
  activeTodaysRide: Ride | null;
  /** Timestamp when the tour context snapshot was last refreshed */
  activeSnapshotRefreshedAt: string | null;
  /** True if the rider is enrolled (REGISTERED or ACTIVE) in the tour context */
  isEnrolled: boolean;
  /** True while loading tour/enrollment data */
  isLoading: boolean;
  /** Every currently ACTIVE tour */
  activeTours: Tour[];
  /** Active tours the rider is registered for (only resolved when several tours are active) */
  registeredTourIds: string[];
  /** The rider's default tour on this device, or null */
  defaultTourId: string | null;
  /** True when several tours are active and the rider must pick the tour context */
  needsTourSelection: boolean;
  /** False until the first tour context resolution after sign-in has finished */
  hasResolvedTourContext: boolean;
  /** Reload the active tours and re-resolve the tour context */
  loadActiveTour: () => Promise<void>;
  /** Make one of the active tours the tour context */
  selectTourContext: (tourId: string, options?: SelectTourContextOptions) => Promise<void>;
  /** Manually set the tour context and enrollment (e.g. after registration) */
  setActiveTour: (tour: Tour | null, enrollment: TourRider | null) => void;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const TourContext = createContext<TourContextValue>({
  activeTour: null,
  enrollment: null,
  activeRides: [],
  activeTodaysRide: null,
  activeSnapshotRefreshedAt: null,
  isEnrolled: false,
  isLoading: false,
  activeTours: [],
  registeredTourIds: [],
  defaultTourId: null,
  needsTourSelection: false,
  hasResolvedTourContext: false,
  loadActiveTour: async () => {},
  selectTourContext: async () => {},
  setActiveTour: () => {},
});

export function useTour(): TourContextValue {
  return useContext(TourContext);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Enrolled statuses that grant access to tour features */
const ENROLLED_STATUSES: TourRiderStatus[] = [
  TourRiderStatus.REGISTERED,
  TourRiderStatus.ACTIVE,
];

/**
 * Pick the tour context from the active tours.
 * Returns null when the rider has to choose.
 */
export function resolveTourContext(
  tours: Tour[],
  { sessionTourId, defaultTourId }: { sessionTourId: string | null; defaultTourId: string | null },
): Tour | null {
  if (tours.length === 0) return null;
  if (tours.length === 1) return tours[0] ?? null;
  return tours.find((tour) => tour.tourId === sessionTourId)
    ?? tours.find((tour) => tour.tourId === defaultTourId)
    ?? null;
}

async function loadRegisteredTourIds(profileId: string): Promise<string[]> {
  try {
    const response = await getProfileTourParticipations(profileId);
    if (!response.success) return [];
    return (response.data?.items ?? [])
      .filter((participation) => (ENROLLED_STATUSES as string[]).includes(participation.status))
      .map((participation) => participation.tourId);
  } catch {
    logger.debug(TAG, 'Tour participations unavailable — picker shows no registration labels');
    return [];
  }
}

async function loadEnrollment(tourId: string, profileId: string): Promise<TourRider | null> {
  try {
    const riderResponse = await getTourRiderByProfile(tourId, profileId);
    logger.debug(TAG, `Response status for rider enrollment in tour ${tourId}: ${riderResponse.success ? 'success' : 'failure'}`);
    return riderResponse.success && riderResponse.data ? riderResponse.data : null;
  } catch {
    logger.debug(TAG, `Rider enrollment unavailable for tour ${tourId}`);
    return null;
  }
}

async function loadRides(tourId: string): Promise<Ride[]> {
  try {
    const ridesResponse = await getTourRides(tourId);
    if (ridesResponse.success) {
      return ridesResponse.data?.items ?? [];
    }
    logger.warn(TAG, ridesResponse.error?.message ?? `Unable to load rides for tour ${tourId}`);
  } catch {
    logger.warn(TAG, `Unable to load rides for tour ${tourId}`);
  }
  return [];
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

interface TourProviderProps {
  children: React.ReactNode;
}

export function TourProvider({ children }: TourProviderProps) {
  const { user } = useAuth();
  const { hasProfile, isLoading: isLoadingProfile } = useRider();
  const profileId = user?.profileId;

  const [activeTour, setActiveTourState] = useState<Tour | null>(null);
  const [enrollment, setEnrollment] = useState<TourRider | null>(null);
  const [activeRides, setActiveRides] = useState<Ride[]>([]);
  const [activeSnapshotRefreshedAt, setActiveSnapshotRefreshedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTours, setActiveTours] = useState<Tour[]>([]);
  const [registeredTourIds, setRegisteredTourIds] = useState<string[]>([]);
  const [defaultTourId, setDefaultTourIdState] = useState<string | null>(null);
  const [needsTourSelection, setNeedsTourSelection] = useState(false);
  const [hasResolvedTourContext, setHasResolvedTourContext] = useState(false);

  /** Latest load/select request; older requests must not overwrite its result. */
  const requestIdRef = useRef(0);

  const isEnrolled = enrollment !== null && ENROLLED_STATUSES.includes(enrollment.status);
  const activeTodaysRide = resolveTodaysRide(activeRides);

  const applySnapshot = useCallback((snapshot: ActiveTourSnapshot | null): void => {
    setActiveTourState(snapshot?.tour ?? null);
    setEnrollment(snapshot?.enrollment ?? null);
    setActiveRides(snapshot?.rides ?? []);
    setActiveSnapshotRefreshedAt(snapshot?.refreshedAt ?? null);
  }, []);

  const clearActiveState = useCallback(async (): Promise<void> => {
    applySnapshot(null);
    await clearActiveTourCache();
  }, [applySnapshot]);

  const clearAllTourState = useCallback(async (): Promise<void> => {
    setActiveTours([]);
    setRegisteredTourIds([]);
    setDefaultTourIdState(null);
    setNeedsTourSelection(false);
    await clearActiveState();
  }, [clearActiveState]);

  /** Load enrollment and rides for the tour context, cache and expose them. */
  const loadTourSnapshot = useCallback(async (
    tour: Tour,
    riderProfileId: string,
    requestId: number,
  ): Promise<void> => {
    const [tourEnrollment, rides] = await Promise.all([
      loadEnrollment(tour.tourId, riderProfileId),
      loadRides(tour.tourId),
    ]);

    if (requestId !== requestIdRef.current) return;

    const snapshot: ActiveTourSnapshot = {
      tour,
      enrollment: tourEnrollment,
      rides,
      refreshedAt: new Date().toISOString(),
    };

    await cacheActiveTourSnapshot(snapshot);
    if (requestId !== requestIdRef.current) return;

    applySnapshot(snapshot);
    setNeedsTourSelection(false);
    logger.info(
      TAG,
      `Tour context: ${tour.tourId} (${tourEnrollment ? `status: ${tourEnrollment.status}` : 'rider not enrolled'})`,
    );
  }, [applySnapshot]);

  const loadActiveTour = useCallback(async (): Promise<void> => {
    if (!profileId) {
      logger.debug(TAG, 'No authenticated user or profileId — skipping tour load');
      await clearAllTourState();
      return;
    }

    if (!hasProfile) {
      logger.info(TAG, 'Rider profile not created yet — skipping active tour load');
      await clearAllTourState();
      return;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      const tours = await getActiveTours();
      if (requestId !== requestIdRef.current) return;

      // A default tour that is no longer active is forgotten.
      let storedDefaultTourId = await getDefaultTourId(profileId);
      if (storedDefaultTourId && !tours.some((tour) => tour.tourId === storedDefaultTourId)) {
        logger.info(TAG, `Default tour ${storedDefaultTourId} is no longer active — clearing it`);
        await clearDefaultTourId(profileId);
        storedDefaultTourId = null;
      }

      const [sessionTourId, registered] = await Promise.all([
        getSessionTourId(profileId),
        tours.length > 1 ? loadRegisteredTourIds(profileId) : Promise.resolve<string[]>([]),
      ]);
      if (requestId !== requestIdRef.current) return;

      setActiveTours(tours);
      setRegisteredTourIds(registered);
      setDefaultTourIdState(storedDefaultTourId);

      if (tours.length === 0) {
        logger.info(TAG, 'No active tours found');
        setNeedsTourSelection(false);
        await clearActiveState();
        return;
      }

      const tour = resolveTourContext(tours, { sessionTourId, defaultTourId: storedDefaultTourId });
      if (!tour) {
        logger.info(TAG, `${tours.length} active tours and no tour chosen — rider must pick one`);
        setNeedsTourSelection(true);
        await clearActiveState();
        return;
      }

      // Keep the session choice in step with the context, so a later change in
      // the number of active tours never switches tours mid-session.
      if (sessionTourId !== tour.tourId) {
        await setSessionTourId(profileId, tour.tourId);
      }

      await loadTourSnapshot(tour, profileId, requestId);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      logger.error(TAG, 'Error loading active tours', err);
      await clearAllTourState();
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setHasResolvedTourContext(true);
      }
    }
  }, [clearActiveState, clearAllTourState, hasProfile, loadTourSnapshot, profileId]);

  const selectTourContext = useCallback(async (
    tourId: string,
    { setAsDefault = false }: SelectTourContextOptions = {},
  ): Promise<void> => {
    const tour = activeTours.find((candidate) => candidate.tourId === tourId);
    if (!profileId || !tour) {
      logger.warn(TAG, `Cannot select tour ${tourId}: not an active tour`);
      return;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      await setSessionTourId(profileId, tourId);
      if (setAsDefault) {
        await setDefaultTourId(profileId, tourId);
        setDefaultTourIdState(tourId);
      } else if (defaultTourId === tourId) {
        await clearDefaultTourId(profileId);
        setDefaultTourIdState(null);
      }

      await loadTourSnapshot(tour, profileId, requestId);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [activeTours, defaultTourId, loadTourSnapshot, profileId]);

  const setActiveTour = useCallback((tour: Tour | null, tourEnrollment: TourRider | null): void => {
    setActiveTourState(tour);
    setEnrollment(tourEnrollment);
    setActiveRides([]);
    setActiveSnapshotRefreshedAt(null);
    if (tour) {
      logger.info(TAG, `Active tour set to ${tour.tourId}`);
    } else {
      logger.info(TAG, 'Active tour cleared');
    }
  }, []);

  // Resolve the tour context when the rider authenticates
  useEffect(() => {
    if (isLoadingProfile) {
      return;
    }

    if (profileId && hasProfile) {
      void loadActiveTour();
    } else {
      requestIdRef.current += 1;
      setIsLoading(false);
      setHasResolvedTourContext(false);
      void clearAllTourState();
    }
  }, [clearAllTourState, hasProfile, isLoadingProfile, profileId, loadActiveTour]);

  const value: TourContextValue = {
    activeTour,
    enrollment,
    activeRides,
    activeTodaysRide,
    activeSnapshotRefreshedAt,
    isEnrolled,
    isLoading,
    activeTours,
    registeredTourIds,
    defaultTourId,
    needsTourSelection,
    hasResolvedTourContext,
    loadActiveTour,
    selectTourContext,
    setActiveTour,
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
