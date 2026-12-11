/**
 * Join a Tour — tours open for registration and the rider's own applications.
 */

import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TourCard } from '../../components/tour/TourCard';
import { useAuth } from '../../hooks/useAuth';
import {
  getProfileTourParticipations,
  getRegistrationOpenTours,
  getTours,
} from '../../services/api/tourApi';
import { logger } from '../../utils/logger';
import { getApplicantStatusPresentation } from '../../utils/registrationPresentation';
import { isCancelledTour } from '../../utils/tourStatus';
import { registrationErrorMessage, requireData } from './registrationData';
import type { RegistrationStackParamList } from '../../types/navigation';
import type { RegistrationOpenTour } from '../../types/registration';
import type { Tour, TourParticipation } from '../../types/tour';

const TAG = 'TourListScreen';

type Props = NativeStackScreenProps<RegistrationStackParamList, 'OpenTours'>;

/**
 * The tours the rider can see, by ID, for naming applications. Null when they
 * cannot be loaded; the screen still works without them.
 */
async function loadVisibleTours(): Promise<Map<string, Tour> | null> {
  try {
    const payload: unknown = requireData(await getTours());
    const record = payload as { items?: Tour[]; tours?: Tour[] };
    const tours = Array.isArray(payload) ? payload as Tour[] : record.items ?? record.tours ?? [];
    return new Map(tours.map((tour) => [tour.tourId, tour]));
  } catch (error) {
    logger.debug(TAG, 'Tour names unavailable', error);
    return null;
  }
}

export function TourListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const profileId = user?.profileId;
  const [openTours, setOpenTours] = useState<RegistrationOpenTour[]>([]);
  const [applications, setApplications] = useState<TourParticipation[]>([]);
  const [visibleTours, setVisibleTours] = useState<Map<string, Tour> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profileId) {
      setIsLoading(false);
      return;
    }
    setError(null);
    try {
      const [open, participationResponse, tours] = await Promise.all([
        getRegistrationOpenTours(),
        getProfileTourParticipations(profileId),
        loadVisibleTours(),
      ]);
      const participations = requireData(participationResponse).items ?? [];
      setOpenTours(open);
      setApplications(participations.filter((item) => item.preRegistrationId));
      setVisibleTours(tours);
    } catch (loadError) {
      logger.warn(TAG, 'Unable to load tours for registration', loadError);
      setError(registrationErrorMessage(loadError, 'Unable to load tours. Pull down to try again.'));
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [profileId]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingSpinner message="Loading tours..." />
      </SafeAreaView>
    );
  }

  const appliedTourIds = new Set(applications.map((item) => item.tourId));
  const available = openTours.filter((tour) => !appliedTourIds.has(tour.tourId));

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        )}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {applications.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>My registrations</Text>
            {applications.map((application) => {
              const tour = visibleTours?.get(application.tourId);
              // A tour missing from a loaded list is hidden from riders.
              const unavailable = visibleTours !== null && !tour;
              const badge = unavailable
                ? { label: 'Unavailable', color: COLORS.gray[500] }
                : getApplicantStatusPresentation(application.status);
              const name = tour?.name ?? application.tourId;
              const title = tour && isCancelledTour(tour) ? `${name} (Cancelled)` : name;
              const card = (
                <Card style={styles.card}>
                  <View style={styles.row}>
                    <Text style={styles.name}>{title}</Text>
                    <StatusBadge status={badge.label} color={badge.color} />
                  </View>
                  <Text style={styles.meta}>Pre-registration ID {application.preRegistrationId}</Text>
                </Card>
              );
              if (unavailable) return <View key={application.tourId}>{card}</View>;
              return (
                <Pressable
                  key={application.tourId}
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, ${badge.label}`}
                  onPress={() => navigation.navigate('MyRegistration', { tourId: application.tourId })}
                >
                  {card}
                </Pressable>
              );
            })}
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Open tours</Text>
        {available.map((tour) => (
          <TourCard
            key={tour.tourId}
            tour={tour}
            onPress={() => navigation.navigate('RegistrationTourDetails', { tourId: tour.tourId })}
          />
        ))}
        {available.length === 0 && !error ? (
          <Text style={styles.empty}>
            {applications.length > 0
              ? 'No other tours are open for registration.'
              : 'No tours are open for registration right now.'}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 30 },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 12 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  card: { marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', flex: 1 },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 6 },
  empty: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 24 },
});

export default TourListScreen;
