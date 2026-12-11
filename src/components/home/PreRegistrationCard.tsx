/**
 * Home card for a tour context that is open for registration (OPEN): the
 * rider's pre-registration, or an invitation to pre-register. Replaces the
 * tour cards Home shows for an active tour.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../../constants';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { formatEventDateRange } from '../../utils/eventPresentation';
import { getApplicantStatusPresentation } from '../../utils/registrationPresentation';
import type { MyApplication } from '../../types/registration';
import type { Tour } from '../../types/tour';

export interface PreRegistrationCardProps {
  tour: Tour;
  /** The rider's application, or null when they have not pre-registered */
  application: MyApplication | null;
  /** Opens the rider's registration */
  onViewRegistration: () => void;
  /** Opens the tour's registration details, where the rider can pre-register */
  onViewTour: () => void;
}

export function PreRegistrationCard({
  tour,
  application,
  onViewRegistration,
  onViewTour,
}: PreRegistrationCardProps) {
  const badge = application
    ? getApplicantStatusPresentation(application.status, application.statusLabel)
    : null;
  const dates = formatEventDateRange(tour.startDate, tour.endDate);

  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>Pre-registration</Text>
      <Text style={styles.tourName}>{tour.name}</Text>
      {dates ? <Text style={styles.meta}>{dates}</Text> : null}
      <Text style={styles.meta}>Open for registration</Text>

      {application && badge ? (
        <>
          <View style={styles.statusRow}>
            <Text style={[styles.idLine, styles.grow]}>
              Pre-registration ID {application.preRegistrationId}
            </Text>
            <StatusBadge status={badge.label} color={badge.color} />
          </View>
          {application.riderId ? (
            <Text style={styles.idLine}>Rider ID {application.riderId}</Text>
          ) : null}
          <Button title="View my registration" onPress={onViewRegistration} />
        </>
      ) : (
        <>
          <Text style={styles.body}>You have not pre-registered for this tour yet.</Text>
          <Button title="View tour and pre-register" onPress={onViewTour} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heading: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  tourName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  meta: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  grow: {
    flex: 1,
  },
  idLine: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
});

export default PreRegistrationCard;
