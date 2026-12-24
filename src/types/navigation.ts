/**
 * Navigation types for the Tour Rider App.
 */

import type { NavigatorScreenParams } from '@react-navigation/native';

/**
 * Auth stack screens (unauthenticated)
 */
export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  EnforcedPasswordChange: { email?: string } | undefined;
};

/**
 * Main tab screens (authenticated)
 */
export type MainTabParamList = {
  HomeTab: undefined;
  CheckInTab: undefined;
  NotificationsTab: undefined;
  ProfileTab: undefined;
};

/**
 * Main drawer screens (authenticated).
 */
export type MainDrawerParamList = {
  Home: { successMessage?: string } | undefined;
  Notifications: undefined;
  ViewProfile: undefined;
  TrainingChallenge: undefined;
  Tour: NavigatorScreenParams<TourStackParamList> | undefined;
  Events: undefined;
  /** Tour registration journey. */
  JoinTour: NavigatorScreenParams<RegistrationStackParamList> | undefined;
  ChangePassword: undefined;
  /** Only registered while more than one tour is active or open. */
  SwitchTour: undefined;
  /** Only registered while payments can be made or there is history. */
  /** Without `view`, a `tourId` that is not the tour context asks for All tours. */
  Payments: { view?: 'thisTour' | 'all'; tourId?: string } | undefined;
};

/**
 * Event list and details screens. It also holds the registration screens a
 * registration event opens, so that Back returns to the list.
 */
export type EventsStackParamList = Pick<
  RegistrationStackParamList,
  'RegistrationTourDetails' | 'PreRegister' | 'MyRegistration'
> & {
  EventsList: undefined;
  EventDetails: { tourId: string; eventId: string; riderId: string };
  UpcomingTours: undefined;
  PastTours: undefined;
  /** `past`: only historical events of the tour; `all`: every event (for upcoming and past tours). */
  TourEvents: { tourId: string; tourName: string; riderId: string; scope: 'past' | 'all' };
};

/**
 * Tour stack screens under drawer tour entry.
 */
export type TourStackParamList = {
  TourRides: undefined;
  RideDetails: { rideId: string; tourId: string };
  CheckInStatus: { tourId: string; riderId: string; rideId: string; rideNo: number };
};

/**
 * Tour registration stack. Screens work by `tourId` and do not depend on the
 * tour context, because tours open for registration are not active yet.
 */
export type RegistrationStackParamList = {
  OpenTours: undefined;
  /** `eventId` picks the event shown; without it, the tour's pre-registration one. */
  RegistrationTourDetails: { tourId: string; eventId?: string };
  /** `eventId` is the event it was opened from, passed on to My registration. */
  PreRegister: { tourId: string; eventId?: string };
  /** `eventId` picks a registration event; without it, the tour's pre-registration one. */
  MyRegistration: { tourId: string; eventId?: string };
};

/**
 * Home stack screens
 */
export type HomeStackParamList = {
  Home: undefined;
  TourDashboard: { tourId: string };
};

/**
 * Check-in stack screens
 */
export type CheckInStackParamList = {
  CheckInStatus: undefined;
  CheckInHistory: undefined;
};

/**
 * Authenticated app stack screens.
 */
export type AppStackParamList = {
  MainTabs: { successMessage?: string } | undefined;
  ProfileCreation: undefined;
  ChangePassword: undefined;
  /** Forced tour context choice after sign-in when several tours are active. */
  TourSelection: undefined;
  /** Payment modals above the drawer. */
  PaymentStatus: { tourId: string; orderId: string };
  PaymentReceipt: { tourId: string; orderId: string };
  /** Modal of the mock payment gateway; opened only by its launcher. */
  MockUpiApp: {
    launchId: number;
    merchantDisplayName: string;
    title: string;
    amountPaise: number;
  };
};

/**
 * Root navigator
 */
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  Loading: undefined;
};
