import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { EventRow, LinkRow } from '../../components/events/EventRow';
import { useAuth } from '../../hooks/useAuth';
import { useTour } from '../../hooks/useTour';
import { ApiError } from '../../services/api/apiClient';
import { logger } from '../../utils/logger';
import { loadRiderTours, loadTourEvents } from './riderTours';
import type { EventDefinition } from '../../types/event';
import type { EventsStackParamList } from '../../types/navigation';

const TAG = 'EventsScreen';

function errorText(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Events could not be loaded. Check your connection and try again.';
}

/** Active tour with its currently active events, plus links to historical content. */
export function EventsScreen() {
  const { user } = useAuth();
  const { activeTour, enrollment } = useTour();
  const navigation = useNavigation<NativeStackNavigationProp<EventsStackParamList>>();
  const [riderId, setRiderId] = useState<string | null>(null);
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [pastEventCount, setPastEventCount] = useState(0);
  const [pastTourCount, setPastTourCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async (showLoading = true) => {
    if (!user?.profileId) {
      setLoading(false);
      return;
    }
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const riderTours = await loadRiderTours(user.profileId, activeTour, enrollment);
      const active = riderTours.find((item) => item.tour.tourId === activeTour?.tourId);
      setPastTourCount(riderTours.length - (active ? 1 : 0));
      setRiderId(active?.riderId ?? null);

      if (!active) {
        setEvents([]);
        setPastEventCount(0);
        return;
      }
      try {
        const split = await loadTourEvents(active.tour.tourId);
        // If active occurrences cannot be determined, do not hide the tour's events.
        setEvents(split.active ?? split.all);
        setPastEventCount(split.past.length);
      } catch (eventError) {
        logger.debug(TAG, `Unable to load events for tour ${active.tour.tourId}`, eventError);
        setEvents([]);
        setPastEventCount(0);
      }
    } catch (loadError) {
      logger.warn(TAG, 'Unable to load rider event list', loadError);
      setError(errorText(loadError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTour, enrollment, user?.profileId]);

  useFocusEffect(useCallback(() => {
    void loadEvents();
  }, [loadEvents]));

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadEvents(false)} />}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {activeTour && riderId ? (
          <View style={styles.tourGroup}>
            <Text style={styles.tourName}>{activeTour.name}</Text>
            {events.length === 0 ? <Text style={styles.emptyGroup}>No active events right now.</Text> : null}
            {events.map((event) => (
              <EventRow
                key={event.eventId}
                event={event}
                onPress={() => navigation.navigate('EventDetails', {
                  tourId: activeTour.tourId,
                  eventId: event.eventId,
                  riderId,
                })}
              />
            ))}
            {pastEventCount > 0 ? (
              <LinkRow
                label={`Past events of this tour (${pastEventCount})`}
                onPress={() => navigation.navigate('TourEvents', {
                  tourId: activeTour.tourId,
                  tourName: activeTour.name,
                  riderId,
                  scope: 'past',
                })}
              />
            ) : null}
          </View>
        ) : !error ? (
          <Text style={styles.empty}>You have no active tour.</Text>
        ) : null}
        {pastTourCount > 0 ? (
          <LinkRow
            label={`Past tours (${pastTourCount})`}
            onPress={() => navigation.navigate('PastTours')}
          />
        ) : null}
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
  tourGroup: { marginBottom: 14 },
  tourName: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 8 },
  emptyGroup: { color: COLORS.textSecondary, fontSize: 14, paddingVertical: 8 },
});

export default EventsScreen;
