import { navigateForNotificationTarget } from '../../src/navigation/notificationNavigation';
import { navigationRef } from '../../src/navigation/navigationRef';
import { getApiBaseUrl } from '../../src/services/api/apiClient';

jest.mock('../../src/navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(() => true), navigate: jest.fn(), getRootState: jest.fn() },
}));

jest.mock('../../src/services/api/apiClient', () => ({ getApiBaseUrl: jest.fn() }));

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

describe('payment targets', () => {
  const params = { tourId: 'T1', orderId: 'ord_1' };
  /** App stack > drawer, with or without the Payments item. */
  const rootState = (drawerRoutes: string[]) => ({
    routeNames: ['MainTabs', 'PaymentStatus', 'PaymentReceipt'],
    routes: [{ name: 'MainTabs', state: { routeNames: drawerRoutes, routes: [{ name: 'Home' }] } }],
  });

  beforeEach(() => {
    jest.mocked(getApiBaseUrl).mockReturnValue('https://pay.example.com');
    jest.mocked(navigationRef.getRootState).mockReturnValue(rootState(['Home', 'Payments']) as never);
  });

  it('opens the receipt', () => {
    navigateForNotificationTarget('PaymentReceipt', params);
    expect(mockedNavigate).toHaveBeenCalledWith('PaymentReceipt', params);
  });

  it('opens Payments for the tour, which picks This tour or All tours', () => {
    navigateForNotificationTarget('Payments', params);
    expect(mockedNavigate).toHaveBeenCalledWith('Payments', { tourId: 'T1' });
  });

  it.each(['PaymentReceipt', 'Payments'])('takes the tour of %s from the notification', (screen) => {
    navigateForNotificationTarget(screen, { orderId: 'ord_1' }, { fallbackTourId: 'T2' });
    expect(mockedNavigate).toHaveBeenCalledWith(screen, expect.objectContaining({ tourId: 'T2' }));
  });

  it.each([
    ['PaymentReceipt', { tourId: 'T1' }],
    ['PaymentReceipt', { orderId: 'ord_1' }],
    ['Payments', { tourId: 'T1' }],
    ['Payments', undefined],
  ])('falls back for an incomplete %s target %o', (screen, incomplete) => {
    navigateForNotificationTarget(screen, incomplete, { fallbackToInbox: true });
    expect(mockedNavigate.mock.calls).toEqual([['Notifications']]);
  });

  it.each(['PaymentReceipt', 'Payments'])('falls back for %s without a payments URL', (screen) => {
    jest.mocked(getApiBaseUrl).mockReturnValue('');

    navigateForNotificationTarget(screen, params, { fallbackToInbox: true });
    expect(mockedNavigate.mock.calls).toEqual([['Notifications']]);

    mockedNavigate.mockClear();
    navigateForNotificationTarget(screen, params);
    expect(mockedNavigate).not.toHaveBeenCalled();
  });

  it('falls back while Payments is not in the menu', () => {
    jest.mocked(navigationRef.getRootState).mockReturnValue(rootState(['Home']) as never);

    navigateForNotificationTarget('Payments', params, { fallbackToInbox: true });
    expect(mockedNavigate.mock.calls).toEqual([['Notifications']]);
  });
});
