/**
 * Tour details for registration — tour summary, the registration event opened
 * (else the pre-registration one) with its activities, and the entry point to
 * pre-register or follow an existing application.
 */

import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { RegistrationEventDetails } from '../../components/events/RegistrationEventDetails';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatEventDateRange } from '../../utils/eventPresentation';
import {
  canPreRegister,
  getApplicantStatusPresentation,
} from '../../utils/registrationPresentation';
import { useEventTitle, useRegistrationContext } from './registrationData';
import type { RegistrationStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<RegistrationStackParamList, 'RegistrationTourDetails'>;

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export function TourDetailsScreen({ route, navigation }: Props) {
  const { tourId, eventId } = route.params;
  const { data, loading, refreshing, error, refresh } = useRegistrationContext(tourId, eventId);
  useEventTitle(navigation, eventId, data?.event?.eventName);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingSpinner message="Loading tour details..." />
      </SafeAreaView>
    );
  }

  const tour = data?.tour;
  const application = data?.application;
  const badge = application
    ? getApplicantStatusPresentation(application.status, application.statusLabel)
    : null;

  // Only the pre-registration event's own page offers Pre-register.
  const preRegistrationEvent = data?.preRegistrationEvent;
  const otherEvent = data?.event?.eventId !== preRegistrationEvent?.eventId;

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {data && tour ? (
          <>
            <Text style={styles.tourName}>{tour.name}</Text>

            <Card style={styles.card}>
              <DetailRow label="Dates" value={formatEventDateRange(tour.startDate, tour.endDate)} />
              {tour.location ? <DetailRow label="Location" value={tour.location} /> : null}
              {tour.organizer ? <DetailRow label="Organizer" value={tour.organizer} /> : null}
              {tour.rideCount != null ? <DetailRow label="Rides" value={String(tour.rideCount)} /> : null}
            </Card>

            {tour.description ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Description</Text>
                <Text style={styles.body}>{tour.description}</Text>
              </Card>
            ) : null}

            {data.event ? (
              <Card style={styles.card}>
                <RegistrationEventDetails event={data.event} occurrence={data.occurrence} showActivities />
              </Card>
            ) : null}

            {application && badge ? (
              <>
                <View style={styles.statusRow}>
                  <Text style={styles.body}>Your registration {application.preRegistrationId}</Text>
                  <StatusBadge status={badge.label} color={badge.color} />
                </View>
                <Button
                  title="View my registration"
                  onPress={() => navigation.navigate('MyRegistration', { tourId, eventId })}
                />
              </>
            ) : otherEvent && preRegistrationEvent ? (
              <>
                <Text style={styles.notice}>
                  To take part, first pre-register for the tour through {preRegistrationEvent.eventName}.
                </Text>
                <Button
                  title={`View ${preRegistrationEvent.eventName}`}
                  onPress={() => navigation.push('RegistrationTourDetails', {
                    tourId,
                    eventId: preRegistrationEvent.eventId,
                  })}
                />
              </>
            ) : canPreRegister(tour.status, data.event, data.occurrence) ? (
              <Button title="Pre-register" onPress={() => navigation.navigate('PreRegister', { tourId, eventId })} />
            ) : (
              <Text style={styles.closed}>Pre-registration is not open for this tour right now.</Text>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 30 },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 12 },
  tourName: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 16 },
  card: { marginBottom: 16 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  detailLabel: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  detailValue: { color: COLORS.textPrimary, fontSize: 14, flex: 1, textAlign: 'right' },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  body: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  notice: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 12 },
  closed: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 8 },
});

export default TourDetailsScreen;
