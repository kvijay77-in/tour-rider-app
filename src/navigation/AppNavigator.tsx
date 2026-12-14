/**
 * Authenticated app subtree.
 *
 * Mounts authenticated-only providers and renders the main tab navigator.
 * Gates the main app behind profile creation, then the tour context choice
 * when several tours are active.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { RiderProvider } from '../context/RiderContext';
import { TourProvider } from '../context/TourContext';
import { NotificationProvider } from '../context/NotificationContext';
import { PaymentsProvider } from '../context/PaymentsContext';
import { useAuth } from '../hooks/useAuth';
import { useRider } from '../hooks/useRider';
import { useTour } from '../hooks/useTour';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { COLORS } from '../constants';
import { MainDrawerNavigator } from './MainDrawerNavigator';
import { ProfileCreationScreen } from '../screens/profile/ProfileCreationScreen';
import { ChangePasswordScreen } from '../screens/auth/ChangePasswordScreen';
import { TourSelectionScreen } from '../screens/tour/TourSelectionScreen';
import { PaymentReceiptScreen } from '../screens/payments/PaymentReceiptScreen';
import { PaymentStatusScreen } from '../screens/payments/PaymentStatusScreen';
import { MockUpiAppScreen } from '../services/payments/gateway/mock/MockUpiAppScreen';
import type { AppStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<AppStackParamList>();

function AuthenticatedStack() {
  const { user, postLoginRedirect, clearPostLoginRedirect } = useAuth();
  const {
    hasCompleteProfileForAccess,
    hasProfile,
    isLoading: isLoadingProfile,
    isLoadingDefinitions,
  } = useRider();
  const { needsTourSelection, hasResolvedTourContext } = useTour();

  const shouldForceProfileCreation = Boolean(user)
    && !isLoadingProfile
    && !isLoadingDefinitions
    && (!hasProfile || !hasCompleteProfileForAccess || postLoginRedirect === 'ProfileCreation');

  useEffect(() => {
    if (postLoginRedirect) {
      clearPostLoginRedirect();
    }
  }, [postLoginRedirect, clearPostLoginRedirect]);

  // Profile creation comes first; the tour context only loads once a profile exists.
  const shouldForceTourSelection = !shouldForceProfileCreation && needsTourSelection;

  const initialRouteName: keyof AppStackParamList = shouldForceProfileCreation
    ? 'ProfileCreation'
    : shouldForceTourSelection
      ? 'TourSelection'
      : (postLoginRedirect ?? 'MainTabs');

  // Cover the app until the first tour context resolution, so the rider never
  // works in one tour (or none) only to be sent to the tour picker. An overlay
  // rather than a replacement keeps the navigator (and its params) mounted.
  // (While the profile itself loads, Home shows its own spinner.)
  const isResolvingTourContext = Boolean(user?.profileId)
    && !shouldForceProfileCreation
    && hasProfile
    && !hasResolvedTourContext;

  return (
    <View style={styles.container}>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{ headerShown: false }}
      >
        {!shouldForceProfileCreation && !shouldForceTourSelection ? (
          <Stack.Screen name="MainTabs" component={MainDrawerNavigator} />
        ) : null}
        {shouldForceTourSelection ? (
          <Stack.Screen name="TourSelection" component={TourSelectionScreen} />
        ) : null}
        <Stack.Screen name="ProfileCreation" component={ProfileCreationScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        {/* Contained modals, so the TEST strip of the Test app stays above them. */}
        <Stack.Screen
          name="PaymentStatus"
          component={PaymentStatusScreen}
          options={{ presentation: 'containedModal' }}
        />
        <Stack.Screen
          name="PaymentReceipt"
          component={PaymentReceiptScreen}
          options={{ presentation: 'containedModal' }}
        />
        <Stack.Screen
          name="MockUpiApp"
          component={MockUpiAppScreen}
          options={{ presentation: 'containedModal' }}
        />
      </Stack.Navigator>
      {isResolvingTourContext ? (
        <View style={styles.overlay}>
          <LoadingSpinner message="Loading tour..." />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.background,
  },
});

export function AppNavigator() {
  return (
    <RiderProvider>
      <TourProvider>
        <PaymentsProvider>
          <NotificationProvider>
            <AuthenticatedStack />
          </NotificationProvider>
        </PaymentsProvider>
      </TourProvider>
    </RiderProvider>
  );
}
