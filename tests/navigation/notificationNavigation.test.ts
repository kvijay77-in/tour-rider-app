import { navigateForNotificationTarget } from '../../src/navigation/notificationNavigation';
import { navigationRef } from '../../src/navigation/navigationRef';

jest.mock('../../src/navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(() => true), navigate: jest.fn() },
}));

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockedNavigate = navigationRef.navigate as unknown as jest.Mock;

const myRegistration = (tourId: string) => ['JoinTour', { screen: 'MyRegistration', params: { tourId }, initial: false }];

beforeEach(() => mockedNavigate.mockClear());

it.each(['TourRegistration', 'RiderTours'])('opens My registration for the %s target', (screen) => {
  navigateForNotificationTarget(screen, { tourId: 'T1' });
  expect(mockedNavigate).toHaveBeenCalledWith(...myRegistration('T1'));
});

it('falls back to the notification tour ID', () => {
  navigateForNotificationTarget('TourRegistration', undefined, { fallbackTourId: 'T2' });
  expect(mockedNavigate).toHaveBeenCalledWith(...myRegistration('T2'));
});

it('opens the inbox, or does nothing, without a tour ID', () => {
  navigateForNotificationTarget('TourRegistration', {}, { fallbackToInbox: true });
  expect(mockedNavigate).toHaveBeenCalledWith('Notifications');

  mockedNavigate.mockClear();
  navigateForNotificationTarget('RiderTours', {});
  expect(mockedNavigate).not.toHaveBeenCalled();
});
