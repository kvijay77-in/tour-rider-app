/**
 * Current, upcoming and past tour rides list screen.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { Card } from '../../components/common/Card';
import { RideCard, isFutureRide } from '../../components/tour/RideCard';
import { DocumentsSection } from '../../components/tour/DocumentsSection';
import { TourArtifactImage } from '../../components/tour/TourArtifactImage';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SearchableSelectField, type SelectOption } from '../../components/common/SearchableSelectField';
import { getTourRides } from '../../services/api/rideApi';
import { getTours, getProfileTourParticipations } from '../../services/api/tourApi';
import { useTour } from '../../hooks/useTour';
import { useTourArtifactImages } from '../../hooks/useTourArtifactImages';
import { useRider } from '../../hooks/useRider';
import {
  cacheHistoricalTourRides,
  filterHistoricalTours,
  getCachedHistoricalTourRides,
  getCachedHistoricalTours,
  getHistoricalTourCacheRecord,
  sortRidesForDisplay,
  sortToursForDisplay,
  syncHistoricalTourCatalog,
} from '../../services/tourHistoryStore';
import { formatDate } from '../../utils/dateFormatter';
import { logger } from '../../utils/logger';
import { isCancelledTour, isUpcomingTour, sortUpcomingTours } from '../../utils/tourStatus';
import type { Ride } from '../../types/ride';
import type { Tour, TourParticipation } from '../../types/tour';
import type { TourStackParamList } from '../../types/navigation';

const TAG = 'TourScreen';

function formatTourDateRange(startDate?: string, endDate?: string): string {
  if (!startDate || !endDate) {
    return 'Dates unavailable';
  }

  return `${formatDate(startDate)} - ${formatDate(endDate)}`;
}

function extractTourItems(payload: unknown): Tour[] {
  logger.debug(TAG, 'Extracting tour items from payload...');

  if (Array.isArray(payload)) {
    logger.debug(TAG, `Payload is an array with ${payload.length} items`);
    return payload as Tour[];
  }

  if (payload && typeof payload === 'object') {
    const objectPayload = payload as { tours?: unknown; items?: unknown; count?: unknown };
    logger.debug(TAG, `Payload actual keys: ${JSON.stringify(Object.keys(objectPayload))}`);

    if (Array.isArray(objectPayload.tours)) {
      logger.debug(TAG, `Payload has tours array with ${objectPayload.tours.length} items`);
      return objectPayload.tours as Tour[];
    }

    if (Array.isArray(objectPayload.items)) {
      logger.debug(TAG, `Payload has items array with ${objectPayload.items.length} items`);
      return objectPayload.items as Tour[];
    }
  }

  logger.warn(TAG, 'Tours payload did not include a supported tours list key');

  return [];
}

type Props = NativeStackScreenProps<TourStackParamList, 'TourRides'>;

export function TourScreen({ navigation }: Props) {
  const { activeTour, activeRides, enrollment, loadActiveTour } = useTour();
  const { profile } = useRider();
  const [historicalTours, setHistoricalTours] = useState<Tour[]>([]);
  const [upcomingTours, setUpcomingTours] = useState<Tour[]>([]);
  const [selectedTourId, setSelectedTourId] = useState<string | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [isLoadingTours, setIsLoadingTours] = useState(true);
  const [isLoadingRides, setIsLoadingRides] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const catalogRequestIdRef = useRef(0);
  const ridesRequestIdRef = useRef(0);
  const selectedTourIdRef = useRef<string | null>(null);
  const previousActiveTourIdRef = useRef<string | null>(null);
  const [participations, setParticipations] = useState<TourParticipation[]>([]);
  const [documentsRefreshKey, setDocumentsRefreshKey] = useState(0);
  const tourImages = useTourArtifactImages(selectedTourId ?? undefined, documentsRefreshKey);

  useEffect(() => {
    selectedTourIdRef.current = selectedTourId;
  }, [selectedTourId]);

  const loadParticipations = useCallback(async () => {
    if (!profile?.profileId) {
      setParticipations([]);
      return;
    }

    try {
      const response = await getProfileTourParticipations(profile.profileId);
      setParticipations(response.success ? response.data?.items ?? [] : []);
    } catch (error) {
      logger.warn(TAG, 'Failed to load rider tour participations');
      logger.debug(TAG, 'Rider tour participation load failure', error);
      setParticipations([]);
    }
  }, [profile?.profileId]);

  useEffect(() => {
    void loadParticipations();
  }, [loadParticipations]);

  // Current (active) tour first, then upcoming tours, then past tours.
  const pastTours = useMemo(
    () => sortToursForDisplay(historicalTours.filter((tour) => tour.tourId !== activeTour?.tourId)),
    [activeTour?.tourId, historicalTours],
  );

  const availableTours = useMemo(
    () => [
      ...(activeTour ? [activeTour] : []),
      ...upcomingTours.filter((tour) => tour.tourId !== activeTour?.tourId),
      ...pastTours,
    ],
    [activeTour, pastTours, upcomingTours],
  );

  const selectedTour = useMemo(
    () => availableTours.find((tour) => tour.tourId === selectedTourId) ?? null,
    [availableTours, selectedTourId],
  );

  const tourOptions = useMemo<SelectOption[]>(() => {
    logger.debug(TAG, `Generating tour options for ${availableTours.length} available tours`);
    return availableTours.map((tour) => ({
      value: tour.tourId,
      label: tour.name,
      // The name is enough, except for a tour that never took place.
      detail: isCancelledTour(tour) ? 'Cancelled' : '',
      section: tour.tourId === activeTour?.tourId
        ? 'Current Tour'
        : isUpcomingTour(tour) ? 'Upcoming Tours' : 'Past Tours',
    }));
  }, [activeTour?.tourId, availableTours]);

  const loadSelectedTourRides = useCallback(async (tour: Tour | null) => {
    const requestId = ++ridesRequestIdRef.current;

    if (!tour) {
      setRides([]);
      return;
    }

    setIsLoadingRides(true);
    setRides([]);

    try {
      // The tour context (active or open) already holds its rides.
      if (tour.tourId === activeTour?.tourId) {
        if (requestId !== ridesRequestIdRef.current) {
          return;
        }

        setRides(sortRidesForDisplay(activeRides));
        return;
      }

      const cacheRecord = await getHistoricalTourCacheRecord(tour.tourId);
      if (requestId !== ridesRequestIdRef.current) {
        return;
      }

      if (cacheRecord?.ridesSynced) {
        const cachedRides = await getCachedHistoricalTourRides(tour.tourId);
        if (requestId !== ridesRequestIdRef.current) {
          return;
        }

        setRides(sortRidesForDisplay(cachedRides));
        return;
      }

      const ridesResponse = await getTourRides(tour.tourId);
      if (requestId !== ridesRequestIdRef.current) {
        return;
      }

      if (ridesResponse.success) {
        const items = ridesResponse.data?.items ?? [];
        await cacheHistoricalTourRides(tour, items);
        if (requestId !== ridesRequestIdRef.current) {
          return;
        }

        setRides(sortRidesForDisplay(items));
      } else {
        logger.warn(TAG, ridesResponse.error?.message ?? `Unable to load rides for historical tour ${tour.tourId}`);
        setRides([]);
      }
    } catch (loadError) {
      if (requestId !== ridesRequestIdRef.current) {
        return;
      }

      logger.warn(TAG, 'Failed to load selected tour rides');
      logger.debug(TAG, 'Selected tour ride load failure', loadError);
      setRides([]);
    } finally {
      if (requestId === ridesRequestIdRef.current) {
        setIsLoadingRides(false);
      }
    }
  }, [activeRides, activeTour?.tourId]);

  const loadTourData = useCallback(async () => {
    const requestId = ++catalogRequestIdRef.current;
    const currentSelectedTourId = selectedTourIdRef.current;

    try {
      // The server list is the source of truth; the cache covers a failed request.
      let catalog: Tour[] | null = null;
      try {
        const toursResponse = await getTours();
        const fetchedTours = extractTourItems(toursResponse.data);
        if (toursResponse.success || fetchedTours.length > 0) {
          catalog = fetchedTours;
        } else {
          logger.warn(TAG, toursResponse.error?.message ?? 'Unable to load the tour catalog');
        }
      } catch (catalogError) {
        logger.warn(TAG, 'Unable to load the tour catalog');
        logger.debug(TAG, 'Tour catalog load failure', catalogError);
      }
      if (requestId !== catalogRequestIdRef.current) {
        return;
      }

      // Upcoming tours still change, so they are never cached.
      const nextUpcomingTours = sortUpcomingTours((catalog ?? []).filter(isUpcomingTour));
      let nextHistoricalTours: Tour[];
      if (catalog) {
        nextHistoricalTours = filterHistoricalTours(catalog);
        await syncHistoricalTourCatalog(catalog);
      } else {
        nextHistoricalTours = await getCachedHistoricalTours();
      }

      if (requestId !== catalogRequestIdRef.current) {
        return;
      }

      setUpcomingTours(nextUpcomingTours);
      setHistoricalTours(nextHistoricalTours);
      logger.debug(TAG, `Loaded ${nextUpcomingTours.length} upcoming and ${nextHistoricalTours.length} past tours`);

      const nextSelectedTourId = (() => {
        if (activeTour && !previousActiveTourIdRef.current) {
          return activeTour.tourId;
        }

        if (activeTour && currentSelectedTourId === previousActiveTourIdRef.current) {
          return activeTour.tourId;
        }

        const listedTours = [...nextUpcomingTours, ...nextHistoricalTours, ...(activeTour ? [activeTour] : [])];
        if (currentSelectedTourId && listedTours.some((tour) => tour.tourId === currentSelectedTourId)) {
          return currentSelectedTourId;
        }

        return activeTour?.tourId ?? nextUpcomingTours[0]?.tourId ?? nextHistoricalTours[0]?.tourId ?? null;
      })();

      previousActiveTourIdRef.current = activeTour?.tourId ?? null;
      setSelectedTourId(nextSelectedTourId);
    } catch (err) {
      logger.warn(TAG, 'Failed to load tour data');
      logger.debug(TAG, 'Tour data load failure', err);
      setUpcomingTours([]);
      setHistoricalTours([]);
      setSelectedTourId(null);
      setRides([]);
    } finally {
      if (requestId === catalogRequestIdRef.current) {
        setIsLoadingTours(false);
      }
    }
  }, [activeTour]);

  useEffect(() => {
    void loadTourData();
  }, [loadTourData]);

  useEffect(() => {
    if (!selectedTour) {
      return;
    }

    void loadSelectedTourRides(selectedTour);
  }, [loadSelectedTourRides, selectedTour]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setDocumentsRefreshKey((current) => current + 1);
    await loadActiveTour();
    await loadParticipations();
    await loadTourData();
    setIsRefreshing(false);
  }, [loadActiveTour, loadParticipations, loadTourData]);

  const getParticipation = useCallback((tourId: string): TourParticipation | null => {
    if (tourId === activeTour?.tourId && enrollment) {
      return { ...enrollment, tourId };
    }

    return participations.find(
      (participation) =>
        participation.tourId === tourId
        && (!participation.profileId || participation.profileId === profile?.profileId),
    ) ?? null;
  }, [activeTour?.tourId, enrollment, participations, profile?.profileId]);

  const navigateToRideInfo = useCallback((tourId: string, rideId: string) => {
    navigation.navigate('RideDetails', { rideId, tourId });
  }, [navigation]);

  const openCheckIn = useCallback((tourId: string, rideId: string, rideNo: number) => {
    const participation = getParticipation(tourId);
    if (!participation?.riderId) {
      return;
    }

    navigation.navigate('CheckInStatus', {
      tourId,
      riderId: participation.riderId,
      rideId,
      rideNo,
    });
  }, [getParticipation, navigation]);

  const sortedRides = useMemo(() => sortRidesForDisplay(rides), [rides]);

  // Only riders who participate in the tour (have a riderId) see Check-in, and only for past/current
  // rides of a tour that has started (not one still open for registration).
  const selectedRiderId = selectedTour ? getParticipation(selectedTour.tourId)?.riderId : undefined;
  const isSelectedTourOpen = Boolean(selectedTour && isUpcomingTour(selectedTour));
  const showCheckIn = useCallback(
    (ride: Ride) => Boolean(selectedRiderId) && !isSelectedTourOpen && !isFutureRide(ride),
    [isSelectedTourOpen, selectedRiderId],
  );

  const isSelectedTourCurrent = Boolean(selectedTour && selectedTour.tourId === activeTour?.tourId);
  const selectedTourHeading = isSelectedTourCurrent
    ? 'Current Tour'
    : selectedTour && isUpcomingTour(selectedTour) ? 'Upcoming Tour' : 'Past Tour';
  const selectedTourMessage = !selectedTour
    ? 'No tour selected'
    : isCancelledTour(selectedTour) ? 'Cancelled tour' : `${selectedTour.status} tour`;

  if (isLoadingTours) {
    return <LoadingSpinner message="Loading tours..." />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        {!selectedTour ? (
          <Card>
            <Text style={styles.emptyTitle}>No tours available right now</Text>
            <Text style={styles.emptySubtitle}>
              Current, upcoming and past tours will appear here once they are available.
            </Text>
          </Card>
        ) : (
          <>
            <Card style={styles.headerCard}>
              <Text style={styles.sectionTitle}>{selectedTourHeading}</Text>

              <SearchableSelectField
                label="Tour"
                value={selectedTour.tourId}
                options={tourOptions}
                onSelect={(option) => setSelectedTourId(option.value)}
                placeholder="Select a tour"
                searchPlaceholder="Search tours"
                selectedLabel={selectedTour.name}
              />

              <Text style={styles.tourName}>{selectedTour.name}</Text>
              <Text style={styles.tourMeta}>Tour ID: {selectedTour.tourId}</Text>
              <Text style={styles.tourMeta}>{formatTourDateRange(selectedTour.startDate, selectedTour.endDate)}</Text>
              <Text style={styles.tourMeta}>{selectedTourMessage}</Text>
            </Card>

            <DocumentsSection tourId={selectedTour.tourId} refreshKey={documentsRefreshKey} />

            <TourArtifactImage
              title="Tour Elevation"
              source={tourImages.sources['tour-elevation']}
              loading={tourImages.loading}
              error={tourImages.errors['tour-elevation'] ?? tourImages.error}
              onError={() => void tourImages.onImageError('tour-elevation')}
              onRetry={() => void tourImages.refresh()}
            />

            {isLoadingRides ? (
              <Card>
                <Text style={styles.emptySubtitle}>Loading rides for the selected tour...</Text>
              </Card>
            ) : null}

            {!isLoadingRides && !sortedRides.length ? (
              <Card>
                <Text style={styles.emptySubtitle}>No rides published for this tour yet.</Text>
              </Card>
            ) : null}

            {!isLoadingRides
              ? sortedRides.map((ride) => (
                  <RideCard
                    key={ride.rideId}
                    ride={ride}
                    onPress={() => navigateToRideInfo(selectedTour.tourId, ride.rideId)}
                    showCheckIn={showCheckIn(ride)}
                    onCheckInPress={() => openCheckIn(selectedTour.tourId, ride.rideId, ride.rideNo)}
                  />
                ))
              : null}
          </>
        )}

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
  },
  headerCard: {
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  tourName: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  tourMeta: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },
});

export default TourScreen;
