/**
 * Pre-register for a tour: records the registration event's entry activity,
 * which issues the pre-registration ID.
 */

import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ActivityInputForm } from '../../components/events/ActivityInputForm';
import { ApiError } from '../../services/api/apiClient';
import { submitSelfEventRecord } from '../../services/api/eventApi';
import {
  buildSelfRecordRequest,
  getActivityFormFields,
  getInitialInputValues,
  getParticipantIdExample,
  validateActivityInputs,
} from '../../utils/activityInputs';
import type { ActivityInputValues } from '../../utils/activityInputs';
import { logger } from '../../utils/logger';
import { canPreRegister, getEntryActivity } from '../../utils/registrationPresentation';
import { registrationErrorMessage, requireData, useRegistrationContext } from './registrationData';
import type { RegistrationStackParamList } from '../../types/navigation';

const TAG = 'TourRegistrationScreen';

type Props = NativeStackScreenProps<RegistrationStackParamList, 'PreRegister'>;

export function TourRegistrationScreen({ route, navigation }: Props) {
  const { tourId } = route.params;
  const { data, loading, error, reload } = useRegistrationContext(tourId);
  const [values, setValues] = useState<ActivityInputValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);

  const entry = getEntryActivity(data?.event ?? null);
  const fields = entry ? getActivityFormFields(entry) : [];
  const enabledOptions = data?.occurrence?.activitySelfService
    ?.find((item) => item.activityId === entry?.activityId)?.enabledInputOptions;
  const formValues = { ...getInitialInputValues(fields), ...values };

  const submit = async () => {
    if (!data?.event || !data.occurrence || !entry) return;
    const result = validateActivityInputs(fields, formValues, { enabled: enabledOptions });
    setErrors(result.errors);
    if (!result.valid) return;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const record = requireData(await submitSelfEventRecord(
        tourId,
        data.event.eventId,
        data.occurrence.occurrenceId,
        buildSelfRecordRequest(entry.activityId, result.payload),
      ));
      setIssuedId(record.participant?.preRegistrationId ?? record.participantId ?? record.riderId);
      logger.info(TAG, `Pre-registered for tour ${tourId}`);
    } catch (submitFailure) {
      logger.warn(TAG, `Pre-registration failed for tour ${tourId}`, submitFailure);
      setSubmitError(registrationErrorMessage(
        submitFailure,
        'Unable to pre-register. Check your connection and try again.',
      ));
      // Picks up an application made meanwhile, or a window that has closed.
      if (submitFailure instanceof ApiError) await reload();
    } finally {
      setIsSubmitting(false);
    }
  };

  const viewRegistration = () => navigation.replace('MyRegistration', { tourId });

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingSpinner message="Loading registration..." />
      </SafeAreaView>
    );
  }

  if (issuedId || data?.application) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.successTitle}>
            {issuedId ? 'You are pre-registered' : 'You have already pre-registered'}
          </Text>
          <Text style={styles.body}>Your pre-registration ID is</Text>
          <Text style={styles.issuedId}>{issuedId ?? data?.application?.preRegistrationId}</Text>
          <Text style={styles.body}>
            The organizers will review your registration. A place on the tour is not yet guaranteed.
          </Text>
          <Button title="View my registration" onPress={viewRegistration} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {error || submitError ? (
            <Text accessibilityRole="alert" style={styles.error}>{submitError ?? error}</Text>
          ) : null}
          {data ? (
            <>
              <Text style={styles.title}>{data.tour.name}</Text>
              <Text style={styles.body}>
                Pre-registering tells the organizers that you want to take part. It is not a guaranteed
                place: the organizers confirm participation after reviewing registrations.
              </Text>
              {canPreRegister(data.tour.status, data.event, data.occurrence) ? (
                <>
                  <ActivityInputForm
                    fields={fields}
                    values={formValues}
                    errors={errors}
                    enabledOptions={enabledOptions}
                    participantIdExample={getParticipantIdExample(data.tour.idSequenceConfig?.PRE_REGISTRATION)}
                    disabled={isSubmitting}
                    onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
                  />
                  <Button
                    title="Pre-register"
                    onPress={() => void submit()}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                  />
                </>
              ) : (
                <Text style={styles.body}>Pre-registration is not open for this tour right now.</Text>
              )}
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 30 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 8 },
  body: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 16 },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 12 },
  successTitle: { color: COLORS.success, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  issuedId: { color: COLORS.textPrimary, fontSize: 32, fontWeight: '700' },
});

export default TourRegistrationScreen;
