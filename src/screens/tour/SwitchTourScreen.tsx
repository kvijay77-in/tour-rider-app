/**
 * Drawer screen to switch the tour context between the active and open tours.
 *
 * After a switch the drawer is reset to Home, so no screen keeps data of the
 * previous tour (Tour and Events stacks are rebuilt on next visit).
 */

import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { DrawerNavigationProp } from '@react-navigation/drawer';

import { COLORS } from '../../constants';
import { TourContextPicker } from '../../components/tour/TourContextPicker';
import { useTour } from '../../hooks/useTour';
import type { MainDrawerParamList } from '../../types/navigation';

export function SwitchTourScreen() {
  const navigation = useNavigation<DrawerNavigationProp<MainDrawerParamList>>();
  const {
    activeTour,
    contextTours,
    defaultTourId,
    registeredTourIds,
    applicantStatuses,
    selectTourContext,
  } = useTour();

  const onConfirm = useCallback(async (tourId: string, setAsDefault: boolean) => {
    await selectTourContext(tourId, { setAsDefault });
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }, [navigation, selectTourContext]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <View style={styles.container}>
        <Text style={styles.subtitle}>
          Choose the tour to use in the app.
        </Text>

        <TourContextPicker
          // Remount when the context changes so the preselection follows it.
          key={activeTour?.tourId ?? 'none'}
          tours={contextTours}
          currentTourId={activeTour?.tourId ?? null}
          defaultTourId={defaultTourId}
          registeredTourIds={registeredTourIds}
          applicantStatuses={applicantStatuses}
          confirmLabel="Switch tour"
          onConfirm={onConfirm}
        />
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
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
});

export default SwitchTourScreen;
