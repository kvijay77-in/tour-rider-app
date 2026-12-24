import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { EventsScreen } from '../../src/screens/events/EventsScreen';
import { useTour } from '../../src/hooks/useTour';

const mockNavigation = { navigate: jest.fn(), getParent: jest.fn() };

jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useNavigation: () => mockNavigation,
  };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('../../src/services/api/apiClient', () => ({ ApiError: class ApiError extends Error {} }));
jest.mock('../../src/screens/events/riderTours', () => ({
  loadRiderTours: jest.fn(async () => []),
  loadRegistrationEvents: jest.fn(async () => [{ eventId: 'BRIEF', eventName: 'Briefing' }]),
  loadTourEvents: jest.fn(),
}));
jest.mock('../../src/hooks/useAuth', () => {
  const auth = { user: { profileId: 'P' } };
  return { useAuth: () => auth };
});
jest.mock('../../src/hooks/usePayments', () => ({ usePayments: () => ({ refresh: jest.fn() }) }));
jest.mock('../../src/hooks/useTour', () => ({ useTour: jest.fn() }));
jest.mock('../../src/components/events/EventRow', () => ({
  EventRow: ({ event, onPress }: { event: { eventName: string }; onPress: () => void }) => {
    const { Text } = jest.requireActual('../__mocks__/react-native');
    return jest.requireActual('react').createElement(Text, { onPress }, event.eventName);
  },
  LinkRow: () => null,
}));

const activeTour = { tourId: 'T', name: 'Hills', status: 'OPEN' };

beforeEach(() => jest.clearAllMocks());

it.each([
  ['has not pre-registered', null, 'RegistrationTourDetails'],
  ['has pre-registered', { preRegistrationId: 'P1' }, 'MyRegistration'],
])('opens a registration event within Events when the rider %s', async (_case, application, route) => {
  const context = { activeTour, enrollment: null, application };
  jest.mocked(useTour).mockReturnValue(context as never);
  const screen = render(<EventsScreen />);

  await waitFor(() => expect(screen.getByText('Briefing')).toBeTruthy());
  fireEvent.press(screen.getByText('Briefing'));

  expect(mockNavigation.navigate).toHaveBeenCalledWith(route, { tourId: 'T', eventId: 'BRIEF' });
  // Leaving for the Join a Tour stack would send Back to its tour list.
  expect(mockNavigation.getParent).not.toHaveBeenCalled();
});
