/**
 * Tour Context — manages the rider's tour context.
 *
 * Depends on AuthContext — loads the context tours once authenticated.
 * The context tours are every ACTIVE tour plus every OPEN tour (open for
 * registration). Exactly one of them is the "tour context" the whole app
 * works with (exposed as `activeTour`).
 *
 * The tour context is resolved on every load (see `resolveTourContext`):
 * 1. One context tour      → that tour.
 * 2. Several context tours → the tour picked in this sign-in session, else the
 *    tour the rider asked to remember on this device (the default tour), else
 *    the rider must pick one (`needsTourSelection`).
 * A default tour that is neither ACTIVE nor OPEN any more is forgotten.
 *
 * For an OPEN tour the rider usually has no Rider ID yet: their pre-tour
 * application (pre-registration ID and status) is exposed as `application`.
 *
 * See docs/design/architecture.md § Tour context.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

import { useAuth } from './AuthContext';
import { useRider } from './RiderContext';
import { getMyApplication } from '../services/api/applicantApi';
import { getTourRides } from '../services/api/rideApi';
import {
  getActiveTours,
  getOpenTours,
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
import { isUpcomingTour, sortUpcomingTours } from '../utils/tourStatus';
import type { Ride } from '../types/ride';
import type { ApplicantStatus, MyApplication } from '../types/registration';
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
  /** The tour context: the tour the app works with (ACTIVE or OPEN), or null */
  activeTour: Tour | null;
  /** The rider's enrollment record for the tour context */
  enrollment: TourRider | null;
  /** The rider's application for the tour context; only loaded for an OPEN tour */
  application: MyApplication | null;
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
  /** Every tour that can be the tour context: ACTIVE tours, then OPEN tours */
  contextTours: Tour[];
  /** Context tours the rider is registered for (only resolved when there are several) */
  registeredTourIds: string[];
  /** Pre-tour application status by tour, for applications without a Rider ID yet */
  applicantStatuses: Record<string, ApplicantStatus>;
  /** The rider's default tour on this device, or null */
  defaultTourId: string | null;
  /** True when there are several context tours and the rider must pick one */
  needsTourSelection: boolean;
  /** False until the first tour context resolution after sign-in has finished */
  hasResolvedTourContext: boolean;
  /** Reload the context tours and re-resolve the tour context */
  loadActiveTour: () => Promise<void>;
  /** Reload the rider's application for an OPEN tour context */
  refreshApplication: () => Promise<void>;
  /** Make one of the context tours the tour context */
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
  application: null,
  activeRides: [],
  activeTodaysRide: null,
  activeSnapshotRefreshedAt: null,
  isEnrolled: false,
  isLoading: false,
  contextTours: [],
  registeredTourIds: [],
  applicantStatuses: {},
  defaultTourId: null,
  needsTourSelection: false,
  hasResolvedTourContext: false,
  loadActiveTour: async () => {},
  refreshApplication: async () => {},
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
 * Pick the tour context from the context tours.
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

/**
 * ACTIVE tours first, then OPEN tours soonest first; a tour listed by both
 * requests is kept once, as ACTIVE.
 */
export function mergeContextTours(activeTours: Tour[], openTours: Tour[]): Tour[] {
  const activeIds = new Set(activeTours.map((tour) => tour.tourId));
  return [
    ...activeTours,
    ...sortUpcomingTours(openTours.filter((tour) => !activeIds.has(tour.tourId))),
  ];
}

/** Every tour that can be the tour context. Throws when either list cannot be loaded. */
async function loadContextTours(): Promise<Tour[]> {
  const [activeTours, openTours] = await Promise.all([getActiveTours(), getOpenTours()]);
  return mergeContextTours(activeTours, openTours);
}

interface ParticipationLabels {
  registeredTourIds: string[];
  applicantStatuses: Record<string, ApplicantStatus>;
}

const NO_LABELS: ParticipationLabels = { registeredTourIds: [], applicantStatuses: {} };

async function loadParticipationLabels(profileId: string): Promise<ParticipationLabels> {
  try {
    const response = await getProfileTourParticipations(profileId);
    if (!response.success) return NO_LABELS;
    const labels: ParticipationLabels = { registeredTourIds: [], applicantStatuses: {} };
    for (const participation of response.data?.items ?? []) {
      if ((ENROLLED_STATUSES as string[]).includes(participation.status)) {
        labels.registeredTourIds.push(participation.tourId);
      } else if (participation.preRegistrationId) {
        labels.applicantStatuses[participation.tourId] = participation.status as ApplicantStatus;
      }
    }
    return labels;
  } catch {
    logger.debug(TAG, 'Tour participations unavailable — picker shows no registration labels');
    return NO_LABELS;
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

/** The rider's application for an OPEN tour; null when not applied or unavailable. */
async function loadApplication(tour: Tour): Promise<MyApplication | null> {
  if (!isUpcomingTour(tour)) return null;
  try {
    return await getMyApplication(tour.tourId);
  } catch {
    logger.debug(TAG, `Application unavailable for tour ${tour.tourId}`);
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
  const [application, setApplication] = useState<MyApplication | null>(null);
  const [activeRides, setActiveRides] = useState<Ride[]>([]);
  const [activeSnapshotRefreshedAt, setActiveSnapshotRefreshedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [contextTours, setContextTours] = useState<Tour[]>([]);
  const [participationLabels, setParticipationLabels] = useState<ParticipationLabels>(NO_LABELS);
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
    setApplication(null);
    await clearActiveTourCache();
  }, [applySnapshot]);

  const clearAllTourState = useCallback(async (): Promise<void> => {
    setContextTours([]);
    setParticipationLabels(NO_LABELS);
    setDefaultTourIdState(null);
    setNeedsTourSelection(false);
    await clearActiveState();
  }, [clearActiveState]);

  /** Load enrollment, application and rides for the tour context, cache and expose them. */
  const loadTourSnapshot = useCallback(async (
    tour: Tour,
    riderProfileId: string,
    requestId: number,
  ): Promise<void> => {
    const [tourEnrollment, tourApplication, rides] = await Promise.all([
      loadEnrollment(tour.tourId, riderProfileId),
      loadApplication(tour),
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
    setApplication(tourApplication);
    setNeedsTourSelection(false);
    logger.info(
      TAG,
      `Tour context: ${tour.tourId} [${tour.status}] (${tourEnrollment ? `status: ${tourEnrollment.status}` : 'rider not enrolled'}${tourApplication ? `, application ${tourApplication.preRegistrationId}: ${tourApplication.status}` : ''})`,
    );
  }, [applySnapshot]);

  const loadActiveTour = useCallback(async (): Promise<void> => {
    if (!profileId) {
      logger.debug(TAG, 'No authenticated user or profileId — skipping tour load');
      await clearAllTourState();
      return;
    }

    if (!hasProfile) {
      logger.info(TAG, 'Rider profile not created yet — skipping tour context load');
      await clearAllTourState();
      return;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      const tours = await loadContextTours();
      if (requestId !== requestIdRef.current) return;

      // A default tour that is neither ACTIVE nor OPEN any more is forgotten.
      let storedDefaultTourId = await getDefaultTourId(profileId);
      if (storedDefaultTourId && !tours.some((tour) => tour.tourId === storedDefaultTourId)) {
        logger.info(TAG, `Default tour ${storedDefaultTourId} is no longer active or open — clearing it`);
        await clearDefaultTourId(profileId);
        storedDefaultTourId = null;
      }

      const [sessionTourId, labels] = await Promise.all([
        getSessionTourId(profileId),
        tours.length > 1 ? loadParticipationLabels(profileId) : Promise.resolve(NO_LABELS),
      ]);
      if (requestId !== requestIdRef.current) return;

      setContextTours(tours);
      setParticipationLabels(labels);
      setDefaultTourIdState(storedDefaultTourId);

      if (tours.length === 0) {
        logger.info(TAG, 'No active or open tours found');
        setNeedsTourSelection(false);
        await clearActiveState();
        return;
      }

      const tour = resolveTourContext(tours, { sessionTourId, defaultTourId: storedDefaultTourId });
      if (!tour) {
        logger.info(TAG, `${tours.length} active or open tours and no tour chosen — rider must pick one`);
        setNeedsTourSelection(true);
        await clearActiveState();
        return;
      }

      // Keep the session choice in step with the context, so a later change in
      // the number of context tours never switches tours mid-session.
      if (sessionTourId !== tour.tourId) {
        await setSessionTourId(profileId, tour.tourId);
      }

      await loadTourSnapshot(tour, profileId, requestId);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      logger.error(TAG, 'Error loading active and open tours', err);
      await clearAllTourState();
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setHasResolvedTourContext(true);
      }
    }
  }, [clearActiveState, clearAllTourState, hasProfile, loadTourSnapshot, profileId]);

  const refreshApplication = useCallback(async (): Promise<void> => {
    if (!activeTour || !isUpcomingTour(activeTour)) return;
    // Any load or switch started meanwhile supersedes this refresh.
    const requestId = requestIdRef.current;
    const next = await loadApplication(activeTour);
    if (requestId === requestIdRef.current) setApplication(next);
  }, [activeTour]);

  const selectTourContext = useCallback(async (
    tourId: string,
    { setAsDefault = false }: SelectTourContextOptions = {},
  ): Promise<void> => {
    const tour = contextTours.find((candidate) => candidate.tourId === tourId);
    if (!profileId || !tour) {
      logger.warn(TAG, `Cannot select tour ${tourId}: not an active or open tour`);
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
  }, [contextTours, defaultTourId, loadTourSnapshot, profileId]);

  const setActiveTour = useCallback((tour: Tour | null, tourEnrollment: TourRider | null): void => {
    setActiveTourState(tour);
    setEnrollment(tourEnrollment);
    setApplication(null);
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
    application,
    activeRides,
    activeTodaysRide,
    activeSnapshotRefreshedAt,
    isEnrolled,
    isLoading,
    contextTours,
    registeredTourIds: participationLabels.registeredTourIds,
    applicantStatuses: participationLabels.applicantStatuses,
    defaultTourId,
    needsTourSelection,
    hasResolvedTourContext,
    loadActiveTour,
    refreshApplication,
    selectTourContext,
    setActiveTour,
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
