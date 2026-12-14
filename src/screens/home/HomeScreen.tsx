/**
 * Home screen with profile summary, today's ride and events, quick navigation cards, and latest notifications.
 * For a tour context that is open for registration (OPEN), a pre-registration card replaces the tour cards.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '../../constants';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ProfileSummaryCard } from '../../components/home/ProfileSummaryCard';
import { HomeSectionCard } from '../../components/home/HomeSectionCard';
import { PreRegistrationCard } from '../../components/home/PreRegistrationCard';
import { PaymentDueCard } from '../../components/payments/PaymentDueCard';
import { SelfCheckInPanel } from '../../components/checkin/SelfCheckInPanel';
import { EventRow } from '../../components/events/EventRow';
import { RideCard, isFutureRide, isTodayRide } from '../../components/tour/RideCard';
import { useAuth } from '../../hooks/useAuth';
import { useDueItems } from '../../hooks/useDueItems';
import { useRider } from '../../hooks/useRider';
import { useNotifications } from '../../hooks/useNotifications';
import { usePayments } from '../../hooks/usePayments';
import { useTour } from '../../hooks/useTour';
import { useTourArtifactImages } from '../../hooks/useTourArtifactImages';
import { loadRiderTours, loadTourEvents } from '../events/riderTours';
import { getRelativeTime } from '../../utils/dateFormatter';
import { logger } from '../../utils/logger';
import { isPaymentsMenuVisible } from '../../utils/paymentPresentation';
import { isUpcomingTour } from '../../utils/tourStatus';
import type { EventDefinition } from '../../types/event';

const TAG = 'HomeScreen';

interface HomeNavigation {
  navigate: (screen: string, params?: Record<string, unknown>) => void;
  setParams?: (params: { successMessage?: string }) => void;
}

interface HomeRoute {
  params?: {
    successMessage?: string;
  };
}

interface Props {
  navigation: HomeNavigation;
  route?: HomeRoute;
}

export function HomeScreen({ navigation, route }: Props) {
  const { profile, isLoading } = useRider();
  const { latestItems } = useNotifications();
  const { user } = useAuth();
  const { refresh: refreshPayments, isConfigured, paymentsEnabledFor, hasHistory } = usePayments();
  const { items: dueItems, reload: reloadDueItems } = useDueItems();
  const {
    activeTour,
    activeRides,
    enrollment,
    application,
    loadActiveTour,
    refreshApplication,
  } = useTour();
  const isOpenTour = Boolean(activeTour && isUpcomingTour(activeTour));
  // The tour images belong to the tour cards, which an open tour does not show.
  const tourImages = useTourArtifactImages(isOpenTour ? undefined : activeTour?.tourId);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [todaysEvents, setTodaysEvents] = useState<EventDefinition[]>([]);
  // Resolved like the Events screen: participation records first, enrollment as fallback.
  const [riderId, setRiderId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const eventsRequestIdRef = useRef(0);

  const profileId = user?.profileId;
  const todaysRide = useMemo(() => activeRides.find(isTodayRide) ?? null, [activeRides]);

  const loadTodaysEvents = useCallback(async () => {
    const requestId = ++eventsRequestIdRef.current;
    // An open tour has not started: no today's ride or events.
    if (!profileId || !activeTour || isOpenTour) {
      setRiderId(null);
      setTodaysEvents([]);
      return;
    }

    try {
      const riderTours = await loadRiderTours(profileId, activeTour, enrollment);
      if (requestId !== eventsRequestIdRef.current) return;
      const active = riderTours.find((item) => item.tour.tourId === activeTour.tourId);
      setRiderId(active?.riderId ?? null);
      if (!active) {
        setTodaysEvents([]);
        return;
      }

      const split = await loadTourEvents(active.tour.tourId);
      if (requestId !== eventsRequestIdRef.current) return;
      // Same rule as the Events screen: if active occurrences cannot be determined, do not hide the tour's events.
      setTodaysEvents(split.active ?? split.all);
    } catch (loadError) {
      if (requestId !== eventsRequestIdRef.current) return;
      logger.debug(TAG, `Unable to load events for tour ${activeTour.tourId}`, loadError);
      setTodaysEvents([]);
    }
  }, [activeTour, enrollment, isOpenTour, profileId]);

  useFocusEffect(useCallback(() => {
    void loadTodaysEvents();
  }, [loadTodaysEvents]));

  // Pre-registering happens in Join a Tour; show the latest status on return.
  useFocusEffect(useCallback(() => {
    if (isOpenTour) void refreshApplication();
  }, [isOpenTour, refreshApplication]));

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    // Not awaited: an unreachable payments API must not hold the spinner.
    void refreshPayments();
    void reloadDueItems();
    try {
      await loadActiveTour();
      await loadTodaysEvents();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadActiveTour, loadTodaysEvents, refreshPayments, reloadDueItems]);

  useEffect(() => {
    const incomingMessage = route?.params?.successMessage;
    if (!incomingMessage) {
      return;
    }

    setSuccessMessage(incomingMessage);
    navigation.setParams?.({ successMessage: undefined });

    const timer = setTimeout(() => {
      setSuccessMessage(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [navigation, route?.params?.successMessage]);

  // The card opens Payments, so it shows only while that screen is there.
  const showDueCard = isPaymentsMenuVisible({
    isConfigured,
    paymentsEnabled: paymentsEnabledFor(activeTour),
    hasHistory,
  });

  if (isLoading && !profile) {
    return <LoadingSpinner message="Loading home..." />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void onRefresh()} />}
      >
        {successMessage ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{successMessage}</Text>
          </View>
        ) : null}

        <View style={styles.rowOne}>
          <ProfileSummaryCard
            profile={profile}
            onPress={() => navigation.navigate('ViewProfile')}
          />
        </View>

        {showDueCard ? (
          <PaymentDueCard
            items={dueItems}
            onPress={() => navigation.navigate('Payments', { view: 'thisTour' })}
          />
        ) : null}

        {activeTour && isOpenTour ? (
          <PreRegistrationCard
            tour={activeTour}
            application={application}
            onViewRegistration={() => navigation.navigate('JoinTour', {
              screen: 'MyRegistration',
              params: { tourId: activeTour.tourId },
              // Keep the tour list underneath, so Back works.
              initial: false,
            })}
            onViewTour={() => navigation.navigate('JoinTour', {
              screen: 'RegistrationTourDetails',
              params: { tourId: activeTour.tourId },
              initial: false,
            })}
          />
        ) : null}

        {todaysRide && activeTour && !isOpenTour ? (
          <View style={styles.todaySection}>
            <Text style={styles.todayTitle}>Today's Ride</Text>
            <RideCard
              ride={todaysRide}
              onPress={() => navigation.navigate('Tour', {
                screen: 'RideDetails',
                params: { rideId: todaysRide.rideId, tourId: activeTour.tourId },
              })}
              // Same rule as the Tour screen: only tour participants check in, and only for past/current rides.
              showCheckIn={Boolean(riderId) && !isFutureRide(todaysRide)}
              onCheckInPress={() => navigation.navigate('Tour', {
                screen: 'CheckInStatus',
                params: {
                  tourId: activeTour.tourId,
                  riderId,
                  rideId: todaysRide.rideId,
                  rideNo: todaysRide.rideNo,
                },
              })}
            />
          </View>
        ) : null}

        {todaysEvents.length > 0 && activeTour && riderId ? (
          <View style={styles.todaySection}>
            <Text style={styles.todayTitle}>Today's Events</Text>
            {todaysEvents.map((event) => (
              <EventRow
                key={event.eventId}
                event={event}
                onPress={() => navigation.navigate('Events', {
                  screen: 'EventDetails',
                  params: { tourId: activeTour.tourId, eventId: event.eventId, riderId },
                })}
              />
            ))}
          </View>
        ) : null}

        {!isOpenTour ? (
          <View style={styles.rowTwo}>
            <HomeSectionCard
              title="Training Challenge"
              subtitle="Track your prep journey"
              imageSource={tourImages.sources['training-challenge']}
              onImageError={() => void tourImages.onImageError('training-challenge')}
              imageError={tourImages.errors['training-challenge'] ?? tourImages.error}
              onRetry={() => void tourImages.refresh()}
              onPress={() => navigation.navigate('TrainingChallenge')}
            />
            <HomeSectionCard
              title="Tour"
              subtitle={activeTour?.name}
              imageSource={tourImages.sources['ride-plan']}
              onImageError={() => void tourImages.onImageError('ride-plan')}
              imageError={tourImages.errors['ride-plan'] ?? tourImages.error}
              onRetry={() => void tourImages.refresh()}
              onPress={() => navigation.navigate('Tour')}
            />
          </View>
        ) : null}

        {!isOpenTour ? <SelfCheckInPanel /> : null}

        <View style={styles.rowThree}>
          <Card style={styles.newsCard}>
            <View style={styles.newsHeader}>
              <Ionicons name="notifications-outline" size={20} color={COLORS.textPrimary} />
              <Text style={styles.newsTitle}>Latest Notifications</Text>
            </View>

            {latestItems.length ? latestItems.map((item) => (
              <View key={item.notificationId} style={styles.notificationRow}>
                <View style={styles.notificationTextBlock}>
                  <Text style={styles.notificationTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.notificationBody} numberOfLines={2}>
                    {item.body}
                  </Text>
                </View>
                <Text style={styles.notificationTime}>{getRelativeTime(item.createdAt)}</Text>
              </View>
            )) : (
              <Text style={styles.newsSubtitle}>No notifications yet.</Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open notifications inbox"
              onPress={() => navigation.navigate('Notifications')}
              style={({ pressed }) => [styles.newsLinkButton, pressed ? styles.newsLinkPressed : null]}
            >
              <Text style={styles.newsLink}>Open notifications inbox</Text>
            </Pressable>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  banner: {
    backgroundColor: COLORS.success,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  bannerText: {
    color: COLORS.white,
    textAlign: 'center',
    fontWeight: '600',
  },
  rowOne: {
    flexShrink: 0,
    minHeight: 150,
  },
  todaySection: {
    gap: 8,
  },
  todayTitle: {
    fontSize: 18,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  rowTwo: {
    flexShrink: 0,
    minHeight: 130,
    flexDirection: 'row',
    gap: 12,
  },
  rowThree: {
    flexShrink: 0,
    minHeight: 220,
  },
  newsCard: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  newsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newsTitle: {
    fontSize: 18,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  newsSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  notificationRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: 10,
    gap: 4,
  },
  notificationTextBlock: {
    gap: 2,
  },
  notificationTitle: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  notificationBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  notificationTime: {
    fontSize: 12,
    color: COLORS.textDisabled,
  },
  newsLink: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
  },
  newsLinkButton: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  newsLinkPressed: {
    opacity: 0.7,
  },
});

export default HomeScreen;
