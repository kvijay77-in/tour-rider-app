import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { LinkRow } from '../../components/events/EventRow';
import { useAuth } from '../../hooks/useAuth';
import { useTour } from '../../hooks/useTour';
import { logger } from '../../utils/logger';
import { isCancelledTour } from '../../utils/tourStatus';
import { loadRiderTours, type RiderTour } from './riderTours';
import type { EventsStackParamList } from '../../types/navigation';
import type { Tour } from '../../types/tour';

const TAG = 'RiderTourList';

type Props = {
  /** Which of the rider's tours to list. The tour context is never listed. */
  include: (tour: Tour) => boolean;
  emptyText: string;
};

/** The rider's tours of one group, each linking to its events. */
export function RiderTourList({ include, emptyText }: Props) {
  const { user } = useAuth();
  const { activeTour, enrollment } = useTour();
  const navigation = useNavigation<NativeStackNavigationProp<EventsStackParamList>>();
  const [tours, setTours] = useState<RiderTour[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (!user?.profileId) {
      setLoading(false);
      return;
    }
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const all = await loadRiderTours(user.profileId, activeTour, enrollment);
      setTours(all.filter((item) => item.tour.tourId !== activeTour?.tourId && include(item.tour)));
    } catch (loadError) {
      logger.warn(TAG, 'Unable to load tours', loadError);
      setError('Tours could not be loaded. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTour, enrollment, include, user?.profileId]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(false)} />}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {!error && tours.length === 0 ? <Text style={styles.empty}>{emptyText}</Text> : null}
        {tours.map(({ tour, riderId }) => (
          <LinkRow
            key={tour.tourId}
            label={isCancelledTour(tour) ? `${tour.name} (Cancelled)` : tour.name}
            onPress={() => navigation.navigate('TourEvents', {
              tourId: tour.tourId,
              tourName: tour.name,
              riderId,
              scope: 'all',
            })}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 30, flexGrow: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 12 },
  empty: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 48, fontSize: 15 },
});
