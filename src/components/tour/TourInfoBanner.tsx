/**
 * Tour information banner — shows tour name, current day progress, and status.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { COLORS } from '../../constants';
import { StatusBadge } from '../common/StatusBadge';
import { getTourStatusPresentation } from '../../utils/tourStatus';
import type { Tour } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TourInfoBannerProps {
  /** Active tour data */
  tour: Tour;
  /** Current day number (1-based) */
  currentDay: number;
  /** Total days in the tour */
  totalDays: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TourInfoBanner({ tour, currentDay, totalDays }: TourInfoBannerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.tourName} numberOfLines={1}>
          {tour.name}
        </Text>
        <StatusBadge status={tour.status} color={getTourStatusPresentation(tour.status).color} />
      </View>

      <Text style={styles.dayProgress}>
        Day {currentDay} of {totalDays}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  tourName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
    flex: 1,
    marginRight: 8,
  },
  dayProgress: {
    fontSize: 14,
    color: COLORS.white,
    opacity: 0.9,
  },
});

export default TourInfoBanner;
