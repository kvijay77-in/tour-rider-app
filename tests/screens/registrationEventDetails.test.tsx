import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { TourDetailsScreen } from '../../src/screens/tour/TourDetailsScreen';
import { getMyApplication } from '../../src/services/api/applicantApi';
import { getEventBootstrap } from '../../src/services/api/eventApi';
import { getTourDetails } from '../../src/services/api/tourApi';

jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../../src/services/api/apiClient', () => ({
  ApiError: class ApiError extends Error {},
  apiClient: {},
}));
jest.mock('../../src/services/api/tourApi', () => ({ getTourDetails: jest.fn() }));
jest.mock('../../src/services/api/eventApi', () => ({
  getEventBootstrap: jest.fn(),
  getRiderEventProgress: jest.fn(async () => ({ success: true, data: { items: [] } })),
}));
jest.mock('../../src/services/api/applicantApi', () => ({ getMyApplication: jest.fn() }));
jest.mock('../../src/components/common/LoadingSpinner', () => ({ LoadingSpinner: () => null }));
jest.mock('../../src/components/common/StatusBadge', () => ({ StatusBadge: () => null }));
jest.mock('../../src/components/common/Card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('../../src/components/common/Button', () => ({
  Button: ({ title, onPress }: { title: string; onPress: () => void }) => {
    const { Text } = jest.requireActual('../__mocks__/react-native');
    return jest.requireActual('react').createElement(Text, { onPress }, title);
  },
}));

const event = (eventId: string, eventName: string, activity: object) => ({
  eventId,
  eventName,
  eventType: 'SINGLE',
  location: `${eventName} venue`,
  participantScope: 'APPLICANT',
  activities: [{ activityId: `${eventId}-A`, sequenceNo: 1, ...activity }],
});

const occurrence = (eventId: string) => ({
  eventId,
  occurrenceId: `${eventId}-O`,
  status: 'ACTIVE',
  activitySelfService: [{
    activityId: `${eventId}-A`, selfServiceAllowed: true, eligible: true, windowOpen: true,
  }],
});

const renderScreen = (
  params: { tourId: string; eventId?: string },
  { navigate = jest.fn(), push = jest.fn(), setOptions = jest.fn() } = {},
) => render(
  <TourDetailsScreen navigation={{ navigate, push, setOptions } as never} route={{ params } as never} />,
);

beforeEach(() => {
  jest.mocked(getTourDetails).mockResolvedValue({
    success: true,
    data: { tourId: 'T', name: 'Hills', status: 'OPEN', registrationEventId: 'PRE' },
  } as never);
  jest.mocked(getEventBootstrap).mockResolvedValue({
    success: true,
    data: {
      events: [
        event('PRE', 'Pre-registration', { name: 'Apply', effect: 'CREATE_PARTICIPANT' }),
        event('BRIEF', 'Briefing', { name: 'Attend briefing' }),
      ],
      activeOccurrences: [occurrence('PRE'), occurrence('BRIEF')],
    },
  } as never);
  jest.mocked(getMyApplication).mockResolvedValue(null);
});

it('shows the event opened to a rider who has not pre-registered', async () => {
  const push = jest.fn();
  const setOptions = jest.fn();
  const screen = renderScreen({ tourId: 'T', eventId: 'BRIEF' }, { push, setOptions });

  await waitFor(() => expect(screen.getByText('Briefing')).toBeTruthy());
  expect(setOptions).toHaveBeenLastCalledWith({ title: 'Event - Briefing' });
  expect(screen.getByText('Attend briefing')).toBeTruthy();
  expect(screen.queryByText('Apply')).toBeNull();
  // Another event's page must not pre-register; it leads to the event that does.
  expect(screen.queryByText('Pre-register')).toBeNull();
  fireEvent.press(screen.getByText('View Pre-registration'));
  expect(push).toHaveBeenCalledWith('RegistrationTourDetails', { tourId: 'T', eventId: 'PRE' });
});

it('shows the pre-registration event when no event is asked for', async () => {
  const setOptions = jest.fn();
  const screen = renderScreen({ tourId: 'T' }, { setOptions });

  await waitFor(() => expect(screen.getByText('Apply')).toBeTruthy());
  expect(screen.queryByText('Briefing')).toBeNull();
  expect(screen.getByText('Pre-register')).toBeTruthy();
  // Join a Tour keeps its own title.
  expect(setOptions).not.toHaveBeenCalled();
});

it('keeps the event when opening the registration of a rider who has applied', async () => {
  jest.mocked(getMyApplication).mockResolvedValue({ preRegistrationId: 'P1', status: 'CONFIRMED' } as never);
  const navigate = jest.fn();
  const screen = renderScreen({ tourId: 'T', eventId: 'BRIEF' }, { navigate });

  await waitFor(() => expect(screen.getByText('View my registration')).toBeTruthy());
  fireEvent.press(screen.getByText('View my registration'));
  expect(navigate).toHaveBeenCalledWith('MyRegistration', { tourId: 'T', eventId: 'BRIEF' });
});
