import React from 'react';
import { act, renderAsync } from '@testing-library/react-native';

jest.mock('../../src/config/subscription.config', () => ({
  subscriptionConfig: {
    organizer: null,
    auth: {
      userPoolId: 'test-pool',
      userPoolClientId: 'test-client',
    },
    api: {
      baseUrl: 'https://example.test',
    },
  },
  isSingleSubscriptionMode: () => false,
}));

import { StageType } from '../../src/constants/stages';
import {
  TourProvider,
  mergeContextTours,
  resolveTourContext,
  useTour,
} from '../../src/context/TourContext';
import { RideStatus, type Ride } from '../../src/types/ride';
import { TourRiderStatus, TourStatus, type Tour, type TourRider } from '../../src/types/tour';

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('../../src/context/RiderContext', () => ({
  useRider: jest.fn(),
}));

jest.mock('../../src/services/api/tourApi', () => ({
  getActiveTours: jest.fn(),
  getOpenTours: jest.fn(),
  getProfileTourParticipations: jest.fn(),
  getTourRiderByProfile: jest.fn(),
}));

jest.mock('../../src/services/api/applicantApi', () => ({
  getMyApplication: jest.fn(),
}));

const mockPreferences = {
  defaults: new Map<string, string>(),
  session: null as { profileId: string; tourId: string } | null,
};

jest.mock('../../src/services/tourContextPreferenceStore', () => ({
  getDefaultTourId: jest.fn(async (profileId: string) => mockPreferences.defaults.get(profileId) ?? null),
  setDefaultTourId: jest.fn(async (profileId: string, tourId: string) => {
    mockPreferences.defaults.set(profileId, tourId);
  }),
  clearDefaultTourId: jest.fn(async (profileId: string) => {
    mockPreferences.defaults.delete(profileId);
  }),
  getSessionTourId: jest.fn(async (profileId: string) => (
    mockPreferences.session?.profileId === profileId ? mockPreferences.session.tourId : null
  )),
  setSessionTourId: jest.fn(async (profileId: string, tourId: string) => {
    mockPreferences.session = { profileId, tourId };
  }),
}));

jest.mock('../../src/services/api/rideApi', () => ({
  getTourRides: jest.fn(),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

jest.mock('../../src/services/activeTourStore', () => {
  const actual = jest.requireActual('../../src/services/activeTourStore');
  return {
    ...actual,
    cacheActiveTourSnapshot: jest.fn(),
    clearActiveTourCache: jest.fn(),
    getCachedActiveTourSnapshot: jest.fn(),
  };
});

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { useAuth } = jest.requireMock('../../src/context/AuthContext') as {
  useAuth: jest.Mock;
};

const { useRider } = jest.requireMock('../../src/context/RiderContext') as {
  useRider: jest.Mock;
};

const {
  getActiveTours,
  getOpenTours,
  getProfileTourParticipations,
  getTourRiderByProfile,
} = jest.requireMock('../../src/services/api/tourApi') as {
  getActiveTours: jest.Mock;
  getOpenTours: jest.Mock;
  getProfileTourParticipations: jest.Mock;
  getTourRiderByProfile: jest.Mock;
};

const { getMyApplication } = jest.requireMock('../../src/services/api/applicantApi') as {
  getMyApplication: jest.Mock;
};

const { getTourRides } = jest.requireMock('../../src/services/api/rideApi') as {
  getTourRides: jest.Mock;
};

const {
  cacheActiveTourSnapshot,
  getCachedActiveTourSnapshot,
} = jest.requireMock('../../src/services/activeTourStore') as {
  cacheActiveTourSnapshot: jest.Mock;
  getCachedActiveTourSnapshot: jest.Mock;
};

const { clearDefaultTourId } = jest.requireMock('../../src/services/tourContextPreferenceStore') as {
  clearDefaultTourId: jest.Mock;
};

const baseTour = (): Tour => ({
  tourId: 'TOT-2026',
  name: 'Tour of Tamilnadu 2026',
  startDate: '2026-02-10',
  endDate: '2026-02-17',
  status: TourStatus.ACTIVE,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
});

const baseEnrollment = (): TourRider => ({
  riderId: 'R57',
  profileId: 'PROFILE-1',
  status: TourRiderStatus.ACTIVE,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
});

const baseRide = (): Ride => ({
  rideId: 'RIDE001',
  date: '2026-02-12',
  rideNo: 1,
  name: 'Day 1',
  startLocation: 'Chennai',
  finishLocation: 'Pondicherry',
  totalDistance: 120,
  stages: [
    {
      stageId: 'S000',
      stageNumber: 0,
      type: StageType.START,
      name: 'Start',
    },
  ],
  status: RideStatus.ACTIVE,
});

const secondTour = (): Tour => ({
  ...baseTour(),
  tourId: 'TOK-2026',
  name: 'Tour of Kerala 2026',
});

const openTour = (): Tour => ({
  ...baseTour(),
  tourId: 'TOT-2027',
  name: 'Tour of Tamilnadu 2027',
  startDate: '2027-02-10',
  endDate: '2027-02-17',
  status: TourStatus.OPEN,
});

const laterOpenTour = (): Tour => ({
  ...openTour(),
  tourId: 'TOK-2027',
  name: 'Tour of Kerala 2027',
  startDate: '2027-05-01',
  endDate: '2027-05-08',
});

type TourContextValue = ReturnType<typeof useTour>;
let latestContext: TourContextValue | null = null;

function Consumer() {
  const context = useTour();
  latestContext = context;
  const { activeTour, activeRides, activeTodaysRide, enrollment, isEnrolled, isLoading } = context;

  return (
    React.createElement(
      'Text',
      { testID: 'payload' },
      JSON.stringify({
        activeTourId: activeTour?.tourId ?? null,
        enrollmentStatus: enrollment?.status ?? null,
        isEnrolled,
        activeRideIds: activeRides.map((ride) => ride.rideId),
        todaysRideId: activeTodaysRide?.rideId ?? null,
        isLoading,
      }),
    )
  );
}

function context(): TourContextValue {
  if (!latestContext) throw new Error('TourProvider not rendered');
  return latestContext;
}

async function flushEffects(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 20; i += 1) {
      await Promise.resolve();
    }
  });
}

async function renderProvider() {
  const renderer = await renderAsync(
    React.createElement(TourProvider, null, React.createElement(Consumer)),
  );
  await flushEffects();
  return renderer;
}

describe('TourProvider', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date('2026-02-12T09:00:00.000Z'));
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    useAuth.mockReturnValue({ user: { profileId: 'PROFILE-1' } });
    useRider.mockReturnValue({ hasProfile: true, isLoading: false });
    mockPreferences.defaults.clear();
    mockPreferences.session = null;
    latestContext = null;
    getOpenTours.mockResolvedValue([]);
    getMyApplication.mockResolvedValue(null);
    getProfileTourParticipations.mockResolvedValue({ success: true, data: { items: [] } });
    getTourRiderByProfile.mockResolvedValue({ success: true, data: baseEnrollment() });
    getTourRides.mockResolvedValue({ success: true, data: { items: [] } });
    cacheActiveTourSnapshot.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    consoleErrorSpy.mockRestore();
  });

  it('refreshes the active snapshot once and exposes cached active ride data', async () => {
    const tour = baseTour();
    const enrollment = baseEnrollment();
    const ride = baseRide();
    const snapshot = {
      tour,
      enrollment,
      rides: [ride],
      refreshedAt: '2026-02-12T09:00:00.000Z',
    };

    getActiveTours.mockResolvedValue([tour]);
    getTourRiderByProfile.mockResolvedValue({ success: true, data: enrollment });
    getTourRides.mockResolvedValue({ success: true, data: { items: [ride] } });
    cacheActiveTourSnapshot.mockResolvedValue(undefined);
    getCachedActiveTourSnapshot.mockResolvedValue(snapshot);

    const renderer = await renderAsync(
      React.createElement(TourProvider, null, React.createElement(Consumer)),
    );

    await flushEffects();

    expect(getActiveTours).toHaveBeenCalledTimes(1);
    expect(getTourRiderByProfile).toHaveBeenCalledTimes(1);
    expect(getTourRides).toHaveBeenCalledTimes(1);
    expect(cacheActiveTourSnapshot).toHaveBeenCalledWith(snapshot);

    const payload = renderer.getByTestId('payload').props.children as string;
    const parsed = JSON.parse(payload) as {
      activeTourId: string | null;
      enrollmentStatus: string | null;
      isEnrolled: boolean;
      activeRideIds: string[];
    };

    expect(parsed.activeTourId).toBe('TOT-2026');
    expect(parsed.activeRideIds).toContain('RIDE001');
    expect(parsed.enrollmentStatus).toBe('ACTIVE');
    expect(parsed.isEnrolled).toBe(true);
  });

  it('keeps active tour and rides available when rider is not enrolled', async () => {
    const tour = baseTour();
    const ride = baseRide();
    const snapshot = {
      tour,
      enrollment: null,
      rides: [ride],
      refreshedAt: '2026-02-12T09:00:00.000Z',
    };

    getActiveTours.mockResolvedValue([tour]);
    getTourRiderByProfile.mockRejectedValue(new Error('Not enrolled'));
    getTourRides.mockResolvedValue({ success: true, data: { items: [ride] } });
    cacheActiveTourSnapshot.mockResolvedValue(undefined);
    getCachedActiveTourSnapshot.mockResolvedValue(snapshot);

    const renderer = await renderAsync(
      React.createElement(TourProvider, null, React.createElement(Consumer)),
    );

    await flushEffects();

    expect(getActiveTours).toHaveBeenCalledTimes(1);
    expect(getTourRiderByProfile).toHaveBeenCalledTimes(1);
    expect(getTourRides).toHaveBeenCalledTimes(1);
    expect(cacheActiveTourSnapshot).toHaveBeenCalledWith(snapshot);

    const payload = renderer.getByTestId('payload').props.children as string;
    const parsed = JSON.parse(payload) as {
      activeTourId: string | null;
      enrollmentStatus: string | null;
      isEnrolled: boolean;
      activeRideIds: string[];
    };

    expect(parsed.activeTourId).toBe('TOT-2026');
    expect(parsed.activeRideIds).toContain('RIDE001');
    expect(parsed.enrollmentStatus).toBeNull();
    expect(parsed.isEnrolled).toBe(false);
  });

  it('uses the only active tour, records it for the session and forgets a stale default', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'OLD-TOUR');
    getActiveTours.mockResolvedValue([baseTour()]);

    await renderProvider();

    expect(context().activeTour?.tourId).toBe('TOT-2026');
    expect(context().needsTourSelection).toBe(false);
    expect(context().hasResolvedTourContext).toBe(true);
    expect(clearDefaultTourId).toHaveBeenCalledWith('PROFILE-1');
    expect(mockPreferences.defaults.has('PROFILE-1')).toBe(false);
    expect(mockPreferences.session).toEqual({ profileId: 'PROFILE-1', tourId: 'TOT-2026' });
    expect(getProfileTourParticipations).not.toHaveBeenCalled();
  });

  it('asks the rider to choose when several tours are active and none is chosen', async () => {
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);
    getProfileTourParticipations.mockResolvedValue({
      success: true,
      data: { items: [{ ...baseEnrollment(), tourId: 'TOK-2026' }] },
    });

    await renderProvider();

    expect(context().needsTourSelection).toBe(true);
    expect(context().activeTour).toBeNull();
    expect(context().contextTours.map((tour) => tour.tourId)).toEqual(['TOT-2026', 'TOK-2026']);
    expect(context().registeredTourIds).toEqual(['TOK-2026']);
    expect(context().hasResolvedTourContext).toBe(true);
    expect(getTourRides).not.toHaveBeenCalled();
  });

  it('uses the default tour when it is still active', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'TOK-2026');
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);

    await renderProvider();

    expect(context().needsTourSelection).toBe(false);
    expect(context().activeTour?.tourId).toBe('TOK-2026');
    expect(context().defaultTourId).toBe('TOK-2026');
    expect(getTourRides).toHaveBeenCalledWith('TOK-2026');
  });

  it('forgets a default tour that is no longer active and asks the rider to choose', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'OLD-TOUR');
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);

    await renderProvider();

    expect(clearDefaultTourId).toHaveBeenCalledWith('PROFILE-1');
    expect(context().defaultTourId).toBeNull();
    expect(context().needsTourSelection).toBe(true);
  });

  it('keeps the tour chosen in this session over the default tour', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'TOT-2026');
    mockPreferences.session = { profileId: 'PROFILE-1', tourId: 'TOK-2026' };
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);

    await renderProvider();

    expect(context().activeTour?.tourId).toBe('TOK-2026');
    expect(context().defaultTourId).toBe('TOT-2026');
  });

  it('switches the tour context and saves the default when asked', async () => {
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);
    await renderProvider();
    expect(context().needsTourSelection).toBe(true);

    await act(async () => {
      await context().selectTourContext('TOK-2026', { setAsDefault: true });
    });

    expect(context().needsTourSelection).toBe(false);
    expect(context().activeTour?.tourId).toBe('TOK-2026');
    expect(context().defaultTourId).toBe('TOK-2026');
    expect(mockPreferences.defaults.get('PROFILE-1')).toBe('TOK-2026');
    expect(mockPreferences.session).toEqual({ profileId: 'PROFILE-1', tourId: 'TOK-2026' });
    expect(cacheActiveTourSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({ tour: expect.objectContaining({ tourId: 'TOK-2026' }) }),
    );
  });

  it('clears the default when the default tour is picked without the default option', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'TOK-2026');
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);
    await renderProvider();

    await act(async () => {
      await context().selectTourContext('TOK-2026', { setAsDefault: false });
    });

    expect(context().defaultTourId).toBeNull();
    expect(mockPreferences.defaults.has('PROFILE-1')).toBe(false);
  });

  it('keeps the default of another tour when switching without the default option', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'TOT-2026');
    getActiveTours.mockResolvedValue([baseTour(), secondTour()]);
    await renderProvider();

    await act(async () => {
      await context().selectTourContext('TOK-2026');
    });

    expect(context().activeTour?.tourId).toBe('TOK-2026');
    expect(context().defaultTourId).toBe('TOT-2026');
  });

  it('has no tour context and forgets the default when no tour is active', async () => {
    mockPreferences.defaults.set('PROFILE-1', 'TOT-2026');
    getActiveTours.mockResolvedValue([]);

    await renderProvider();

    expect(context().activeTour).toBeNull();
    expect(context().needsTourSelection).toBe(false);
    expect(context().hasResolvedTourContext).toBe(true);
    expect(mockPreferences.defaults.has('PROFILE-1')).toBe(false);
  });

  it('does not use cached snapshots to resolve the tour context', async () => {
    getActiveTours.mockResolvedValue([baseTour()]);
    await renderProvider();
    expect(getCachedActiveTourSnapshot).not.toHaveBeenCalled();
  });

  describe('open tours', () => {
    it('offers active and open tours and asks the rider to choose', async () => {
      getActiveTours.mockResolvedValue([baseTour()]);
      getOpenTours.mockResolvedValue([laterOpenTour(), openTour()]);
      getProfileTourParticipations.mockResolvedValue({
        success: true,
        data: {
          items: [
            { tourId: 'TOT-2026', riderId: 'R57', status: 'ACTIVE' },
            { tourId: 'TOT-2027', preRegistrationId: 'P12', status: 'PRE_REGISTERED' },
          ],
        },
      });

      await renderProvider();

      expect(context().needsTourSelection).toBe(true);
      expect(context().activeTour).toBeNull();
      expect(context().contextTours.map((tour) => tour.tourId))
        .toEqual(['TOT-2026', 'TOT-2027', 'TOK-2027']);
      expect(context().registeredTourIds).toEqual(['TOT-2026']);
      expect(context().applicantStatuses).toEqual({ 'TOT-2027': 'PRE_REGISTERED' });
    });

    it('makes the only open tour the tour context when no tour is active', async () => {
      getActiveTours.mockResolvedValue([]);
      getOpenTours.mockResolvedValue([openTour()]);
      getTourRiderByProfile.mockResolvedValue({ success: false });

      await renderProvider();

      expect(context().needsTourSelection).toBe(false);
      expect(context().activeTour?.tourId).toBe('TOT-2027');
      expect(getMyApplication).toHaveBeenCalledWith('TOT-2027');
      expect(context().application).toBeNull();
    });

    it('loads the pre-registration when an open tour is chosen', async () => {
      const application = {
        preRegistrationId: 'P12',
        profileId: 'PROFILE-1',
        status: 'PRE_REGISTERED',
      };
      getActiveTours.mockResolvedValue([baseTour()]);
      getOpenTours.mockResolvedValue([openTour()]);
      getTourRiderByProfile.mockResolvedValue({ success: false });
      getMyApplication.mockResolvedValue(application);
      await renderProvider();

      await act(async () => {
        await context().selectTourContext('TOT-2027', { setAsDefault: true });
      });

      expect(context().activeTour?.tourId).toBe('TOT-2027');
      expect(context().application).toEqual(application);
      expect(context().enrollment).toBeNull();
      expect(mockPreferences.defaults.get('PROFILE-1')).toBe('TOT-2027');
    });

    it('keeps a remembered open tour and does not load an application for an active tour', async () => {
      mockPreferences.defaults.set('PROFILE-1', 'TOT-2026');
      getActiveTours.mockResolvedValue([baseTour()]);
      getOpenTours.mockResolvedValue([openTour()]);

      await renderProvider();

      expect(context().activeTour?.tourId).toBe('TOT-2026');
      expect(context().defaultTourId).toBe('TOT-2026');
      expect(getMyApplication).not.toHaveBeenCalled();
      expect(context().application).toBeNull();
    });

    it('forgets a default tour once it is neither active nor open', async () => {
      mockPreferences.defaults.set('PROFILE-1', 'TOK-2026');
      getActiveTours.mockResolvedValue([baseTour()]);
      getOpenTours.mockResolvedValue([openTour()]);

      await renderProvider();

      expect(clearDefaultTourId).toHaveBeenCalledWith('PROFILE-1');
      expect(context().needsTourSelection).toBe(true);
    });

    it('has no tour context when the open tours cannot be loaded', async () => {
      getActiveTours.mockResolvedValue([baseTour()]);
      getOpenTours.mockRejectedValue(new Error('offline'));

      await renderProvider();

      expect(context().activeTour).toBeNull();
      expect(context().contextTours).toEqual([]);
      expect(context().hasResolvedTourContext).toBe(true);
    });
  });
});

describe('mergeContextTours', () => {
  it('lists active tours first, then open tours soonest first, each tour once', () => {
    const merged = mergeContextTours(
      [baseTour()],
      [laterOpenTour(), openTour(), { ...baseTour(), status: TourStatus.OPEN }],
    );
    expect(merged.map((tour) => `${tour.tourId}:${tour.status}`))
      .toEqual(['TOT-2026:ACTIVE', 'TOT-2027:OPEN', 'TOK-2027:OPEN']);
  });
});

describe('resolveTourContext', () => {
  const tours = [baseTour(), secondTour()];

  it('returns null without active tours', () => {
    expect(resolveTourContext([], { sessionTourId: 'TOT-2026', defaultTourId: null })).toBeNull();
  });

  it('returns the only active tour regardless of stored choices', () => {
    expect(resolveTourContext([baseTour()], { sessionTourId: 'X', defaultTourId: 'Y' })?.tourId)
      .toBe('TOT-2026');
  });

  it('prefers the session choice, then the default, else null', () => {
    expect(resolveTourContext(tours, { sessionTourId: 'TOK-2026', defaultTourId: 'TOT-2026' })?.tourId)
      .toBe('TOK-2026');
    expect(resolveTourContext(tours, { sessionTourId: null, defaultTourId: 'TOK-2026' })?.tourId)
      .toBe('TOK-2026');
    expect(resolveTourContext(tours, { sessionTourId: 'GONE', defaultTourId: 'GONE' })).toBeNull();
  });
});
