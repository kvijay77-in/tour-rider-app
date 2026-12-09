/**
 * Ride summary card (name, date, route, distance) with an optional check-in corner badge.
 * Shared by the Tour screen ride list and the Home screen "Today's Ride" section.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { COLORS } from '../../constants';
import { Card } from '../common/Card';
import { CheckInCornerBadge, CHECK_IN_BADGE_CLEARANCE } from './CheckInCornerBadge';
import { formatDate } from '../../utils/dateFormatter';
import type { Ride } from '../../types/ride';

export function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** True when the ride's date (YYYY-MM-DD) is after today in local time. */
export function isFutureRide(ride: Ride): boolean {
  return ride.date.slice(0, 10) > localToday();
}

/** True when the ride's date (YYYY-MM-DD) is today in local time. */
export function isTodayRide(ride: Ride): boolean {
  return ride.date.slice(0, 10) === localToday();
}

export interface RideCardProps {
  ride: Ride;
  onPress: () => void;
  /** Show the check-in corner badge. */
  showCheckIn: boolean;
  onCheckInPress: () => void;
}

export function RideCard({ ride, onPress, showCheckIn, onCheckInPress }: RideCardProps) {
  return (
    <View style={styles.rideItem}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open details for ${ride.name}`}
      >
        <Card style={styles.rideCard}>
          <View style={styles.rideTopRow}>
            <Text style={styles.rideName}>{ride.name}</Text>
            <Text style={styles.rideDate}>{formatDate(ride.date)}</Text>
          </View>
          <Text style={styles.routeText}>
            {`${ride.startLocation} -> ${ride.finishLocation}`}
          </Text>
          <Text style={[styles.metaText, showCheckIn && styles.metaTextWithBadge]}>
            {ride.totalDistance} km • {ride.stages.length} stages
          </Text>
        </Card>
      </TouchableOpacity>
      {/* Sibling of the card's touchable (not a child) so taps on the badge never reach the card. */}
      {showCheckIn ? (
        <CheckInCornerBadge
          isLive={isTodayRide(ride)}
          onPress={onCheckInPress}
          accessibilityLabel={`Check-in details for ${ride.name}`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rideItem: {
    position: 'relative',
    marginBottom: 2,
  },
  rideCard: {
    marginBottom: 0,
  },
  rideTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  rideName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rideDate: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  routeText: {
    fontSize: 15,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  metaTextWithBadge: {
    paddingRight: CHECK_IN_BADGE_CLEARANCE,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
});

export default RideCard;
