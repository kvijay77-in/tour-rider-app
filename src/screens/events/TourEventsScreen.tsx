import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { EventRow } from '../../components/events/EventRow';
import { logger } from '../../utils/logger';
import { loadTourEvents } from './riderTours';
import type { EventDefinition } from '../../types/event';
import type { EventsStackParamList } from '../../types/navigation';

const TAG = 'TourEventsScreen';

type Props = NativeStackScreenProps<EventsStackParamList, 'TourEvents'>;

/** Events of one tour: only the historical ones (`past`) or every event (`all`, for upcoming and past tours). */
export function TourEventsScreen({ route }: Props) {
  const { tourId, tourName, riderId, scope } = route.params;
  const navigation = useNavigation<NativeStackNavigationProp<EventsStackParamList>>();
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    try {
      const split = await loadTourEvents(tourId);
      setEvents(scope === 'past' ? split.past : split.all);
    } catch (loadError) {
      // A tour whose events cannot be loaded is treated as having no events.
      logger.debug(TAG, `Unable to load events for tour ${tourId}`, loadError);
      setEvents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tourId, scope]);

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
        <Text style={styles.tourName}>{tourName}</Text>
        {events.length === 0 ? <Text style={styles.empty}>No events listed.</Text> : null}
        {events.map((event) => (
          <EventRow
            key={event.eventId}
            event={event}
            onPress={() => navigation.navigate('EventDetails', { tourId, eventId: event.eventId, riderId })}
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
  tourName: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 8 },
  empty: { color: COLORS.textSecondary, fontSize: 14, paddingVertical: 8 },
});

export default TourEventsScreen;
