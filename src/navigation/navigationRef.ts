import { createNavigationContainerRef } from '@react-navigation/native';

import type { AppStackParamList, MainDrawerParamList } from '../types/navigation';

/**
 * Global navigation ref, typed against the drawer routes that notification
 * deep links target (Notifications, ViewProfile, Tour → RideDetails,
 * JoinTour → MyRegistration), and the payment modals above the drawer.
 */
export const navigationRef = createNavigationContainerRef<
  MainDrawerParamList & Pick<AppStackParamList, 'PaymentStatus' | 'PaymentReceipt' | 'MockUpiApp'>
>();
