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
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { EventRow, LinkRow } from '../../components/events/EventRow';
import { useAuth } from '../../hooks/useAuth';
import { usePayments } from '../../hooks/usePayments';
import { useTour } from '../../hooks/useTour';
import { ApiError } from '../../services/api/apiClient';
import { logger } from '../../utils/logger';
import { getServerErrorMessage } from '../../utils/requestErrorPresentation';
import { isPastTour, isUpcomingTour } from '../../utils/tourStatus';
import { loadRegistrationEvents, loadRiderTours, loadTourEvents } from './riderTours';
import type { EventDefinition } from '../../types/event';
import type { EventsStackParamList, MainDrawerParamList } from '../../types/navigation';

const TAG = 'EventsScreen';

function errorText(error: unknown): string {
  const serverMessage = getServerErrorMessage(error);
  if (serverMessage) return serverMessage;
  return error instanceof ApiError ? error.message : 'Events could not be loaded. Please try again.';
}

/**
 * Active tour with its currently active events, plus links to historical content.
 * For a tour open for registration (OPEN), its registration events instead.
 */
export function EventsScreen() {
  const { user } = useAuth();
  const { refresh: refreshPayments } = usePayments();
  const { activeTour, enrollment, application } = useTour();
  const navigation = useNavigation<NativeStackNavigationProp<EventsStackParamList>>();
  const isOpenTour = Boolean(activeTour && isUpcomingTour(activeTour));
  const [riderId, setRiderId] = useState<string | null>(null);
  const [events, setEvents] = useState<EventDefinition[]>([]);
  const [pastEventCount, setPastEventCount] = useState(0);
  const [upcomingTourCount, setUpcomingTourCount] = useState(0);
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
      const others = riderTours.filter((item) => item.tour.tourId !== activeTour?.tourId);
      setUpcomingTourCount(others.filter((item) => isUpcomingTour(item.tour)).length);
      setPastTourCount(others.filter((item) => isPastTour(item.tour)).length);
      setRiderId(active?.riderId ?? null);

      if (activeTour && isOpenTour) {
        // Registration runs in Join a Tour; its events open the rider's registration there.
        setPastEventCount(0);
        try {
          setEvents(await loadRegistrationEvents(activeTour.tourId));
        } catch (eventError) {
          logger.debug(TAG, `Unable to load registration events for tour ${activeTour.tourId}`, eventError);
          setEvents([]);
        }
        return;
      }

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
  }, [activeTour, enrollment, isOpenTour, user?.profileId]);

  const openRegistration = useCallback((tourId: string, eventId: string) => {
    navigation.getParent<DrawerNavigationProp<MainDrawerParamList>>()?.navigate('JoinTour', application
      ? { screen: 'MyRegistration', params: { tourId, eventId }, initial: false }
      : { screen: 'RegistrationTourDetails', params: { tourId }, initial: false });
  }, [application, navigation]);

  const onRefresh = useCallback(() => {
    void refreshPayments();
    void loadEvents(false);
  }, [loadEvents, refreshPayments]);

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {activeTour && isOpenTour ? (
          <View style={styles.tourGroup}>
            <Text style={styles.tourName}>{activeTour.name}</Text>
            <Text style={styles.tourStatus}>Open for registration</Text>
            {events.length === 0 ? (
              <Text style={styles.emptyGroup}>No registration events yet.</Text>
            ) : null}
            {events.map((event) => (
              <EventRow
                key={event.eventId}
                event={event}
                onPress={() => openRegistration(activeTour.tourId, event.eventId)}
              />
            ))}
          </View>
        ) : activeTour && riderId ? (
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
        {upcomingTourCount > 0 ? (
          <LinkRow
            label={`Upcoming tours (${upcomingTourCount})`}
            onPress={() => navigation.navigate('UpcomingTours')}
          />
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
  tourStatus: { color: COLORS.primary, fontSize: 14, fontWeight: '600', marginTop: -4, marginBottom: 8 },
  emptyGroup: { color: COLORS.textSecondary, fontSize: 14, paddingVertical: 8 },
});

export default EventsScreen;
