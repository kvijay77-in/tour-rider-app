/**
 * Post-login tour selection.
 *
 * Shown instead of the main app while several tours are active or open for
 * registration and no tour context is chosen (no session choice and no default tour). The rider cannot
 * leave it except by choosing a tour or signing out.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '../../constants';
import { TourContextPicker } from '../../components/tour/TourContextPicker';
import { useAuth } from '../../hooks/useAuth';
import { useTour } from '../../hooks/useTour';

export function TourSelectionScreen() {
  const { logout } = useAuth();
  const {
    contextTours,
    defaultTourId,
    registeredTourIds,
    applicantStatuses,
    selectTourContext,
  } = useTour();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>Choose your tour</Text>
        <Text style={styles.subtitle}>
          More than one tour is running or open for registration. Choose the tour to use in the
          app. You can switch tours later from the menu.
        </Text>

        <TourContextPicker
          tours={contextTours}
          defaultTourId={defaultTourId}
          registeredTourIds={registeredTourIds}
          applicantStatuses={applicantStatuses}
          confirmLabel="Continue"
          onConfirm={(tourId, setAsDefault) => selectTourContext(tourId, { setAsDefault })}
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            logout().catch(() => {});
          }}
          style={styles.signOut}
        >
          <Text style={styles.signOutLabel}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  signOut: {
    alignSelf: 'center',
    padding: 8,
  },
  signOutLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.danger,
  },
});

export default TourSelectionScreen;
