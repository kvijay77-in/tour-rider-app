import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { TourScreen } from '../../src/screens/tour/TourScreen';
import { TourListScreen } from '../../src/screens/tour/TourListScreen';
import { UpcomingToursScreen } from '../../src/screens/events/UpcomingToursScreen';
import { PastToursScreen } from '../../src/screens/events/PastToursScreen';
import { loadRegistrationContext } from '../../src/screens/tour/registrationData';
import { ApiError } from '../../src/services/api/apiClient';
import {
  getProfileTourParticipations,
  getRegistrationOpenTours,
  getTourDetails,
  getTours,
} from '../../src/services/api/tourApi';
import { TourStatus, type Tour } from '../../src/types/tour';

jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useNavigation: () => ({ navigate: jest.fn() }),
  };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(async () => { throw new Error('no db'); }) }));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../../src/services/api/apiClient', () => ({
  ApiError: class ApiError extends Error {
    constructor(message: string, public statusCode: number, public errorCode?: string) { super(message); }
  },
  apiClient: {},
}));
jest.mock('../../src/services/api/tourApi', () => ({
  getTours: jest.fn(),
  getTourDetails: jest.fn(),
  getRegistrationOpenTours: jest.fn(),
  getProfileTourParticipations: jest.fn(),
}));
jest.mock('../../src/services/api/rideApi', () => ({
  getTourRides: jest.fn(async () => ({ success: true, data: { items: [] } })),
}));
jest.mock('../../src/services/api/eventApi', () => ({
  getEventBootstrap: jest.fn(async () => ({ success: true, data: {} })),
}));
jest.mock('../../src/services/api/applicantApi', () => ({ getMyApplication: jest.fn(async () => null) }));
jest.mock('../../src/hooks/useAuth', () => {
  const auth = { user: { profileId: 'P' } };
  return { useAuth: () => auth };
});
jest.mock('../../src/hooks/useRider', () => {
  const rider = { profile: { profileId: 'P' } };
  return { useRider: () => rider };
});
jest.mock('../../src/hooks/useTour', () => {
  const context = { activeTour: null, activeRides: [], enrollment: null, loadActiveTour: jest.fn() };
  return { useTour: () => context };
});
jest.mock('../../src/hooks/useTourArtifactImages', () => ({
  useTourArtifactImages: () => ({ sources: {}, errors: {}, loading: false }),
}));
jest.mock('../../src/components/tour/DocumentsSection', () => ({ DocumentsSection: () => null }));
jest.mock('../../src/components/tour/TourArtifactImage', () => ({ TourArtifactImage: () => null }));
jest.mock('../../src/components/tour/RideCard', () => ({ RideCard: () => null, isFutureRide: () => true }));
jest.mock('../../src/components/common/LoadingSpinner', () => ({ LoadingSpinner: () => null }));
jest.mock('../../src/components/common/SearchableSelectField', () => ({
  SearchableSelectField: ({ options }: { options: { label: string; section: string; detail: string }[] }) => {
    const { Text } = jest.requireActual('../__mocks__/react-native');
    const { createElement } = jest.requireActual('react');
    return options.map((o) => createElement(Text, { key: o.label }, `${o.section}|${o.label}|${o.detail}`));
  },
}));
jest.mock('../../src/components/common/StatusBadge', () => ({
  StatusBadge: ({ status }: { status: string }) => {
    const { Text } = jest.requireActual('../__mocks__/react-native');
    return jest.requireActual('react').createElement(Text, null, status);
  },
}));

const tour = (tourId: string, status: TourStatus, extra: Partial<Tour> = {}): Tour => ({
  tourId,
  name: `${tourId} tour`,
  startDate: '2027-02-10',
  endDate: '2027-02-17',
  status,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...extra,
});

const tours = [
  tour('Done', TourStatus.COMPLETED),
  tour('Next', TourStatus.OPEN),
  tour('Off', TourStatus.ARCHIVED, { startDate: '2026-01-01', description: 'Hills - CANCELLED TOUR' }),
];

const participations = (items: object[]) => ({ success: true, data: { items }, timestamp: '' });

beforeEach(() => {
  jest.mocked(getTours).mockResolvedValue({ success: true, data: { tours } as never, timestamp: '' });
  jest.mocked(getProfileTourParticipations).mockResolvedValue(participations(
    tours.map(({ tourId }) => ({ tourId, riderId: 'R1', status: 'REGISTERED' })),
  ) as never);
});

it('lists upcoming tours apart from past tours on the Tour screen', async () => {
  const screen = render(<TourScreen navigation={{ navigate: jest.fn() } as never} route={{} as never} />);

  await waitFor(() => expect(screen.getByText('Upcoming Tours|Next tour|')).toBeTruthy());
  expect(screen.getByText('Past Tours|Done tour|')).toBeTruthy();
  expect(screen.getByText('Past Tours|Off tour|Cancelled')).toBeTruthy();
  // With no active tour the first upcoming tour is selected.
  expect(screen.getByText('Upcoming Tour')).toBeTruthy();
});

it('separates upcoming from past tours in Events', async () => {
  const upcoming = render(<UpcomingToursScreen />);
  await waitFor(() => expect(upcoming.getByText('Next tour')).toBeTruthy());
  expect(upcoming.queryByText('Done tour')).toBeNull();

  const past = render(<PastToursScreen />);
  await waitFor(() => expect(past.getByText('Done tour')).toBeTruthy());
  expect(past.getByText('Off tour (Cancelled)')).toBeTruthy();
  expect(past.queryByText('Next tour')).toBeNull();
});

it('shows an open tour and marks an application for a hidden tour unavailable', async () => {
  const navigate = jest.fn();
  jest.mocked(getRegistrationOpenTours).mockResolvedValue([tour('Fresh', TourStatus.OPEN)]);
  jest.mocked(getProfileTourParticipations).mockResolvedValue(participations([
    { tourId: 'Next', preRegistrationId: 'P1', status: 'CONFIRMED' },
    { tourId: 'HIDDEN-1', preRegistrationId: 'P2', status: 'CONFIRMED' },
  ]) as never);

  const screen = render(<TourListScreen navigation={{ navigate } as never} route={{} as never} />);

  await waitFor(() => expect(screen.getByText('Fresh tour')).toBeTruthy());
  expect(screen.getByText('Open')).toBeTruthy();
  expect(screen.getByText('Unavailable')).toBeTruthy();
  fireEvent.press(screen.getByText('HIDDEN-1'));
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Next tour'));
  expect(navigate).toHaveBeenCalledWith('MyRegistration', { tourId: 'Next' });
});

it('reports a tour answered with 404 as unavailable', async () => {
  jest.mocked(getTourDetails).mockRejectedValue(new ApiError('Tour not found', 404));

  await expect(loadRegistrationContext('HIDDEN-1')).rejects.toMatchObject({ errorCode: 'TOUR_UNAVAILABLE' });
});
