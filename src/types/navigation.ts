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
  ChangePassword: undefined;
  /** Only registered while more than one tour is active. */
  SwitchTour: undefined;
};

/** Event list and details screens. */
export type EventsStackParamList = {
  EventsList: undefined;
  EventDetails: { tourId: string; eventId: string; riderId: string };
  PastTours: undefined;
  /** `past`: only historical events of the tour; `all`: every event (for past tours). */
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
 * Home stack screens
 */
export type HomeStackParamList = {
  Home: undefined;
  TourList: undefined;
  TourDetails: { tourId: string };
  TourRegistration: { tourId: string };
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
};

/**
 * Root navigator
 */
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  Loading: undefined;
};
