/**
 * Check-in status screen — today's check-in progress and list.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '../../constants';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Card } from '../../components/common/Card';
import { StageIndicator } from '../../components/checkin/StageIndicator';
import { CheckInCard } from '../../components/checkin/CheckInCard';
import { SelfCheckInPanel } from '../../components/checkin/SelfCheckInPanel';
import { useTour } from '../../hooks/useTour';
import { getRiderRideCheckIns } from '../../services/api/checkInApi';
import { getRideDetails } from '../../services/api/rideApi';
import { logger } from '../../utils/logger';
import { isUpcomingTour } from '../../utils/tourStatus';
import type { CheckIn } from '../../types/checkin';
import { CheckInStatus } from '../../types/checkin';
import type { Ride } from '../../types/ride';
import type { TourStackParamList } from '../../types/navigation';

const TAG = 'CheckInStatusScreen';

type Props = {
  route?: { params?: TourStackParamList['CheckInStatus'] };
};

/** Keep only records for the selected ride (the API may return the rider's whole history). */
function filterToRide(records: CheckIn[], rideId: string, rideNo?: number): CheckIn[] {
  return records.filter((record) => {
    if (typeof record.rideNo === 'number' && typeof rideNo === 'number') return record.rideNo === rideNo;
    if (record.rideId) return record.rideId === rideId;
    return true;
  });
}

export function CheckInStatusScreen({ route }: Props) {
  const {
    activeTour,
    enrollment,
    activeTodaysRide,
    isLoading: isLoadingActiveTour,
    loadActiveTour,
  } = useTour();

  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [ride, setRide] = useState<Ride | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const routeParams = route?.params;

  const fetchData = useCallback(async () => {
    logger.debug(
      TAG,
      `fetchData: mode=${routeParams ? 'route-params' : 'active-ride'}, routeParams=${JSON.stringify(routeParams ?? null)}, activeTour=${activeTour?.tourId ?? 'none'}, riderId=${enrollment?.riderId ?? 'none'}, todaysRide=${activeTodaysRide ? `${activeTodaysRide.rideId}#${activeTodaysRide.rideNo}` : 'none'}`,
    );
    if (routeParams) {
      setError(null);
      try {
        const [rideResponse, checkInsResponse] = await Promise.all([
          getRideDetails(routeParams.tourId, routeParams.rideId),
          getRiderRideCheckIns(routeParams.tourId, routeParams.riderId, routeParams.rideNo),
        ]);

        logger.debug(
          TAG,
          `GET ride ${routeParams.rideId}: success=${rideResponse.success}; GET riders/${routeParams.riderId}/rides/${routeParams.rideNo}/checkins: success=${checkInsResponse.success}, records=${checkInsResponse.data?.checkIns?.length ?? 0}, available=${checkInsResponse.data?.available}`,
        );
        if (rideResponse.success && rideResponse.data) {
          setRide(rideResponse.data);
        } else {
          setRide(null);
        }

        if (checkInsResponse.success && checkInsResponse.data) {
          const all = checkInsResponse.data.checkIns;
          const scoped = filterToRide(all, routeParams.rideId, routeParams.rideNo);
          logger.debug(TAG, `Check-ins for ride ${routeParams.rideId}#${routeParams.rideNo}: ${all.length} returned, ${scoped.length} kept; rideNos=${JSON.stringify([...new Set(all.map((c) => c.rideNo))])}, rideIds=${JSON.stringify([...new Set(all.map((c) => c.rideId))])}`);
          setCheckIns(scoped);
        } else {
          setCheckIns([]);
        }
      } catch (err) {
        logger.error(TAG, 'Error fetching parameterized check-in data', err);
        setError('Unable to load check-in data. Please try again.');
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
      return;
    }

    if (!activeTour || !enrollment || isUpcomingTour(activeTour)) {
      setCheckIns([]);
      setRide(null);
      setIsLoading(false);
      return;
    }

    setError(null);
    try {
      if (!activeTodaysRide) {
        setCheckIns([]);
        setRide(null);
        return;
      }

      setRide(activeTodaysRide);

      const checkInsResponse = await getRiderRideCheckIns(
        activeTour.tourId,
        enrollment.riderId,
        activeTodaysRide.rideNo,
      );

      logger.debug(TAG, `GET riders/${enrollment.riderId}/rides/${activeTodaysRide.rideNo}/checkins: success=${checkInsResponse.success}, records=${checkInsResponse.data?.checkIns?.length ?? 0}`);
      if (checkInsResponse.success && checkInsResponse.data) {
        const all = checkInsResponse.data.checkIns;
        const scoped = filterToRide(all, activeTodaysRide.rideId, activeTodaysRide.rideNo);
        logger.debug(TAG, `Check-ins for today's ride: ${all.length} returned, ${scoped.length} kept`);
        setCheckIns(scoped);
      } else {
        setCheckIns([]);
      }
    } catch (err) {
      logger.error(TAG, 'Error fetching check-in data', err);
      setError('Unable to load check-in data. Please try again.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [activeTodaysRide, activeTour, enrollment, routeParams]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setIsLoading(true);
    if (!routeParams) {
      await loadActiveTour();
    }
    await fetchData();
  };

  /** Derive overall check-in status from check-in records. */
  const deriveOverallStatus = (): CheckInStatus => {
    if (checkIns.some((c) => c.isQuitRiding)) return CheckInStatus.QUIT_RIDING;
    if (checkIns.some((c) => c.isNotRiding)) return CheckInStatus.NOT_RIDING;
    if (checkIns.length > 0) return CheckInStatus.CHECKED_IN;
    return CheckInStatus.NOT_CHECKED_IN;
  };

  /** Resolve stage name for a check-in. */
  const getStageName = (checkIn: CheckIn): string => {
    if (!ride) return `Stage ${checkIn.stageNumber}`;
    const stage = ride.stages.find((s) => s.stageId === checkIn.stageId);
    return stage?.name ?? `Stage ${checkIn.stageNumber}`;
  };

  if ((isLoading || isLoadingActiveTour) && !refreshing) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingSpinner message="Loading check-in status..." />
      </SafeAreaView>
    );
  }

  if (!routeParams && activeTour && isUpcomingTour(activeTour)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.infoText}>This tour has not started yet. Check-in opens when it starts.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!routeParams && (!activeTour || !enrollment)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.infoText}>No active tour enrollment.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Check-In Status</Text>
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {ride ? (
        <FlatList
          data={checkIns}
          keyExtractor={(item) => item.checkInId}
          ListHeaderComponent={
            <View>
              <SelfCheckInPanel
                expectedTourId={routeParams?.tourId}
                expectedRideId={routeParams?.rideId}
                onRefresh={fetchData}
              />
              <Card style={styles.progressCard}>
                <Text style={styles.rideName}>{ride.name}</Text>
                <StageIndicator
                  stages={ride.stages}
                  checkIns={checkIns}
                  checkInStatus={deriveOverallStatus()}
                />
              </Card>
              {checkIns.length > 0 ? (
                <Text style={styles.sectionTitle}>Check-In Records</Text>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <CheckInCard checkIn={item} stageName={getStageName(item)} />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {routeParams ? 'No check-in recorded for this ride.' : 'No check-ins recorded for today\u2019s ride.'}
            </Text>
          }
        />
      ) : (
        <View style={styles.centered}>
          <Text style={styles.infoText}>
            {routeParams ? 'No check-in details available for this ride.' : 'No ride scheduled for today.'}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorContainer: {
    backgroundColor: COLORS.danger,
    marginHorizontal: 16,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  errorText: {
    color: COLORS.white,
    fontSize: 14,
    textAlign: 'center',
  },
  progressCard: {
    marginBottom: 16,
  },
  rideName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 24,
  },
  infoText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});

export default CheckInStatusScreen;
