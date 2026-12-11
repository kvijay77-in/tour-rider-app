/**
 * Picks the tour context from the active and open tours, with an option to
 * remember the choice as the rider's default tour on this device.
 *
 * Shared by the post-login TourSelection screen and the drawer's Switch Tour
 * screen.
 */

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '../../constants';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/StatusBadge';
import { formatDate } from '../../utils/dateFormatter';
import { logger } from '../../utils/logger';
import { getApplicantStatusPresentation } from '../../utils/registrationPresentation';
import { getTourStatusPresentation, isUpcomingTour } from '../../utils/tourStatus';
import type { ApplicantStatus } from '../../types/registration';
import type { Tour } from '../../types/tour';

const TAG = 'TourContextPicker';

export interface TourContextPickerProps {
  /** The active and open tours to choose from */
  tours: Tour[];
  /** The current tour context, preselected */
  currentTourId?: string | null;
  /** The rider's default tour on this device */
  defaultTourId: string | null;
  /** Tours the rider is registered for */
  registeredTourIds: string[];
  /** Pre-registration status by tour, for applications without a Rider ID yet */
  applicantStatuses?: Record<string, ApplicantStatus>;
  /** Label of the confirm button */
  confirmLabel: string;
  /** Called with the chosen tour; may reject to show an error */
  onConfirm: (tourId: string, setAsDefault: boolean) => Promise<void>;
}

export function TourContextPicker({
  tours,
  currentTourId = null,
  defaultTourId,
  registeredTourIds,
  applicantStatuses = {},
  confirmLabel,
  onConfirm,
}: TourContextPickerProps) {
  const initialTourId = [currentTourId, defaultTourId]
    .find((tourId) => tourId && tours.some((tour) => tour.tourId === tourId)) ?? null;

  const [selectedTourId, setSelectedTourId] = useState<string | null>(initialTourId);
  const [setAsDefault, setSetAsDefault] = useState(initialTourId !== null && initialTourId === defaultTourId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectTour = (tourId: string) => {
    setSelectedTourId(tourId);
    setSetAsDefault(tourId === defaultTourId);
    setError(null);
  };

  const confirm = async () => {
    if (!selectedTourId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(selectedTourId, setAsDefault);
    } catch (confirmError) {
      logger.warn(TAG, 'Tour context change failed', confirmError);
      setError('The tour could not be loaded. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.list} accessibilityRole="radiogroup">
        {tours.map((tour) => {
          const selected = tour.tourId === selectedTourId;
          const openStatus = isUpcomingTour(tour) ? getTourStatusPresentation(tour.status) : null;
          const applicantStatus = applicantStatuses[tour.tourId];
          const applicationBadge = applicantStatus && !registeredTourIds.includes(tour.tourId)
            ? getApplicantStatusPresentation(applicantStatus)
            : null;
          return (
            <Pressable
              key={tour.tourId}
              testID={`tour-option-${tour.tourId}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={tour.name}
              onPress={() => selectTour(tour.tourId)}
              disabled={isSubmitting}
              style={[styles.option, selected ? styles.optionSelected : null]}
            >
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={selected ? COLORS.primary : COLORS.gray[400]}
              />
              <View style={styles.optionText}>
                <Text style={styles.tourName}>{tour.name}</Text>
                <Text style={styles.tourDates}>
                  {formatDate(tour.startDate)} – {formatDate(tour.endDate)}
                </Text>
                <View style={styles.badges}>
                  {openStatus ? (
                    <StatusBadge status={openStatus.label} color={openStatus.color} />
                  ) : null}
                  {tour.tourId === currentTourId ? (
                    <StatusBadge status="Current" color={COLORS.primary} />
                  ) : null}
                  {tour.tourId === defaultTourId ? (
                    <StatusBadge status="Default" color={COLORS.gray[600]} />
                  ) : null}
                  {registeredTourIds.includes(tour.tourId) ? (
                    <StatusBadge status="Registered" color={COLORS.success} />
                  ) : null}
                  {applicationBadge ? (
                    <StatusBadge status={applicationBadge.label} color={applicationBadge.color} />
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          testID="tour-set-default"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: setAsDefault, disabled: !selectedTourId }}
          onPress={() => setSetAsDefault((current) => !current)}
          disabled={!selectedTourId || isSubmitting}
          style={[styles.defaultRow, !selectedTourId ? styles.disabled : null]}
        >
          <Ionicons
            name={setAsDefault ? 'checkbox' : 'square-outline'}
            size={22}
            color={setAsDefault ? COLORS.primary : COLORS.gray[500]}
          />
          <Text style={styles.defaultLabel}>Remember my selection</Text>
        </Pressable>
        <Text style={styles.hint}>
          The remembered tour is marked Default and opens automatically when you sign in on this
          device.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          title={confirmLabel}
          onPress={() => void confirm()}
          disabled={!selectedTourId}
          loading={isSubmitting}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    gap: 12,
    paddingBottom: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  optionSelected: {
    borderColor: COLORS.primary,
    borderWidth: 2,
  },
  optionText: {
    flex: 1,
    gap: 4,
  },
  tourName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tourDates: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  footer: {
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  defaultLabel: {
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  disabled: {
    opacity: 0.5,
  },
  hint: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  error: {
    fontSize: 14,
    color: COLORS.danger,
  },
});

export default TourContextPicker;
