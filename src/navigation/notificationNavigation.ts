import { getApiBaseUrl } from '../services/api/apiClient';
import { logger } from '../utils/logger';
import { navigationRef } from './navigationRef';

const TAG = 'notificationNavigation';

interface NavigateOptions {
  /** Tour id used when the target params do not carry one. */
  fallbackTourId?: string;
  /** When true, unknown/incomplete targets open the Notifications screen. */
  fallbackToInbox?: boolean;
}

interface RouteState {
  routeNames?: string[];
  routes: Array<{ state?: unknown }>;
}

/** Whether any mounted navigator has the route; some are only there at times. */
function hasRoute(state: RouteState | undefined, name: string): boolean {
  if (!state) return false;
  return Boolean(state.routeNames?.includes(name))
    || state.routes.some((route) => hasRoute(route.state as RouteState | undefined, name));
}

/** Open a payment target. False when it cannot be opened, for the usual fallback. */
function openPaymentTarget(
  screen: 'PaymentReceipt' | 'Payments',
  params: Record<string, unknown> | undefined,
  fallbackTourId: string | undefined,
): boolean {
  const tourId = typeof params?.tourId === 'string' ? params.tourId : fallbackTourId;
  const orderId = typeof params?.orderId === 'string' ? params.orderId : undefined;
  // A build without a payments URL has neither screen.
  if (!getApiBaseUrl('payments') || !tourId || !orderId) return false;

  if (screen === 'PaymentReceipt') {
    navigationRef.navigate('PaymentReceipt', { tourId, orderId });
    return true;
  }
  // Payments is in the menu only while payments are on or there is history.
  if (!hasRoute(navigationRef.getRootState(), 'Payments')) return false;
  navigationRef.navigate('Payments', { tourId });
  return true;
}

/**
 * Navigates to the screen a notification target points at.
 * Shared by the push-response handler and the inbox list.
 */
export function navigateForNotificationTarget(
  screen: string,
  params: Record<string, unknown> | undefined,
  { fallbackTourId, fallbackToInbox = false }: NavigateOptions = {},
): void {
  if (!navigationRef.isReady()) {
    return;
  }

  if (screen === 'PROFILE') {
    navigationRef.navigate('ViewProfile');
    return;
  }

  if (screen === 'TOUR') {
    navigationRef.navigate('Tour');
    return;
  }

  // `RiderTours` is the target of older registration rules.
  if (screen === 'TourRegistration' || screen === 'RiderTours') {
    const tourId = typeof params?.tourId === 'string' ? params.tourId : fallbackTourId;

    if (tourId) {
      navigationRef.navigate('JoinTour', {
        screen: 'MyRegistration',
        params: { tourId },
        // Keep the tour list underneath, so Back works.
        initial: false,
      });
      return;
    }
  }

  if (screen === 'RIDE_DETAILS') {
    const rideId = typeof params?.rideId === 'string' ? params.rideId : undefined;
    const tourId = typeof params?.tourId === 'string' ? params.tourId : fallbackTourId;

    if (rideId && tourId) {
      navigationRef.navigate('Tour', {
        screen: 'RideDetails',
        params: { rideId, tourId },
      });
      return;
    }
  }

  if ((screen === 'PaymentReceipt' || screen === 'Payments')
    && openPaymentTarget(screen, params, fallbackTourId)) {
    return;
  }

  if (screen !== 'NOTIFICATIONS') {
    logger.info(TAG, `Notification target ${screen} cannot be opened.`);
  }

  if (fallbackToInbox) {
    navigationRef.navigate('Notifications');
  }
}
