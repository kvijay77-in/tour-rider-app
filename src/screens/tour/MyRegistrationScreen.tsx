/**
 * The rider's application for a tour: status, IDs and the registration
 * activities with the actions the backend currently permits.
 */

import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../constants';
import { KeyboardAwareScrollView } from '../../components/common/KeyboardAwareScrollView';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ActivityInputForm } from '../../components/events/ActivityInputForm';
import { RegistrationEventDetails } from '../../components/events/RegistrationEventDetails';
import { ActivityPayment } from '../../components/payments/ActivityPayment';
import { usePayments } from '../../hooks/usePayments';
import { useStartPayment } from '../../hooks/useStartPayment';
import { submitSelfEventRecord } from '../../services/api/eventApi';
import {
  buildSelfRecordRequest,
  describeInputs,
  getActivityFormFields,
  getInitialInputValues,
  getParticipantIdExample,
  getUnavailableSelections,
  validateActivityInputs,
} from '../../utils/activityInputs';
import type { ActivityInputValues } from '../../utils/activityInputs';
import { formatEventDateRange } from '../../utils/eventPresentation';
import { logger } from '../../utils/logger';
import {
  buildRegistrationTimeline,
  getApplicantStatusPresentation,
  getTimelineStatePresentation,
} from '../../utils/registrationPresentation';
import type { TimelineItem } from '../../utils/registrationPresentation';
import {
  registrationErrorMessage,
  requireData,
  useEventTitle,
  useRegistrationContext,
} from './registrationData';
import type { AppStackParamList, RegistrationStackParamList } from '../../types/navigation';
import { TourStatus } from '../../types/tour';

const TAG = 'MyRegistrationScreen';

type Props = NativeStackScreenProps<RegistrationStackParamList, 'MyRegistration'>;

type ActivityCardProps = {
  item: TimelineItem;
  participantId: string;
  participantIdExample: string;
  busy: boolean;
  onSubmit: (item: TimelineItem, payload: ActivityInputValues) => Promise<boolean>;
  /** This activity's payment is being started. */
  paying: boolean;
  /** Undefined `paymentsEnabled` means it is unknown. */
  paymentsEnabled: boolean | undefined;
  onPay: () => void;
  onCheckStatus: () => void;
  onOptOut: () => void;
};

function ActivityCard({
  item,
  participantId,
  participantIdExample,
  busy,
  onSubmit,
  paying,
  paymentsEnabled,
  onPay,
  onCheckStatus,
  onOptOut,
}: ActivityCardProps) {
  const [values, setValues] = useState<ActivityInputValues | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const { activity, action, submitted, enabledInputOptions } = item;
  const fields = getActivityFormFields(activity);
  const state = getTimelineStatePresentation(item.state);
  const stateLabel = item.optedOut ? 'Opted out' : state.label;
  const dates = formatEventDateRange(item.opensOn, item.closesOn);
  const submittedLines = describeInputs(fields, submitted?.inputs);
  const dropped = values ? getUnavailableSelections(fields, submitted?.inputs, enabledInputOptions) : [];

  const openForm = () => {
    setErrors({});
    setFormError(null);
    setValues(getInitialInputValues(fields, submitted?.inputs, enabledInputOptions));
  };

  const submitForm = async () => {
    if (!values) return;
    const result = validateActivityInputs(fields, values, {
      enabled: enabledInputOptions,
      ownParticipantId: participantId,
      requireValue: activity.effect === 'CAPTURE_INPUT',
    });
    setErrors(result.errors);
    setFormError(result.formError && submitted
      ? `${result.formError} To remove an earlier choice, contact the organizers.`
      : result.formError ?? null);
    if (result.valid && await onSubmit(item, result.payload)) setValues(null);
  };

  const actionTitle = action === 'withdraw'
    ? 'Withdraw'
    : action === 'complete' ? 'Mark complete' : submitted ? 'Update' : 'Choose';

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.activityName}>{activity.name}</Text>
        <StatusBadge status={stateLabel} color={state.color} />
      </View>
      {item.paid ? <Text style={styles.paid}>Paid</Text> : null}
      {dates ? <Text style={styles.meta}>{dates}</Text> : null}
      {activity.notes ? <Text style={styles.meta}>{activity.notes}</Text> : null}
      {item.staffHandled ? <Text style={styles.meta}>Handled by the organizers.</Text> : null}
      {submittedLines.map((line) => <Text key={line} style={styles.submitted}>{line}</Text>)}

      {item.payment ? (
        <ActivityPayment
          payment={item.payment}
          switchUnknown={paymentsEnabled === undefined}
          busy={paying}
          locked={busy}
          onPay={onPay}
          onCheckStatus={onCheckStatus}
        />
      ) : null}
      {item.canOptOut ? (
        <View style={styles.form}>
          <Button title="Opt out" variant="secondary" onPress={onOptOut} disabled={busy} />
        </View>
      ) : null}

      {action && values ? (
        <View style={styles.form}>
          <ActivityInputForm
            fields={fields}
            values={values}
            errors={errors}
            enabledOptions={enabledInputOptions}
            participantIdExample={participantIdExample}
            disabled={busy}
            onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
          />
          {dropped.length > 0 ? (
            <Text style={styles.meta}>
              No longer available and removed if you submit: {dropped.join(', ')}.
            </Text>
          ) : null}
          {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}
          <View style={styles.buttons}>
            <Button
              title={action === 'withdraw' ? 'Withdraw' : 'Submit'}
              variant={action === 'withdraw' ? 'danger' : 'primary'}
              onPress={() => void submitForm()}
              disabled={busy}
            />
            <Button title="Close" variant="secondary" onPress={() => setValues(null)} disabled={busy} />
          </View>
        </View>
      ) : action ? (
        <View style={styles.form}>
          <Button
            title={actionTitle}
            variant={action === 'withdraw' ? 'danger' : 'primary'}
            onPress={fields.length > 0 ? openForm : () => void onSubmit(item, {})}
            disabled={busy}
          />
        </View>
      ) : null}
    </Card>
  );
}

export function MyRegistrationScreen({ route, navigation }: Props) {
  const { tourId, eventId: requestedEventId } = route.params;
  const { data, loading, refreshing, error, refresh, reload } = useRegistrationContext(tourId, requestedEventId);
  useEventTitle(navigation, requestedEventId, data?.event?.eventName);
  const [busy, setBusy] = useState(false);
  const appNavigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { paymentsEnabledFor, ordersFor, refreshTourPayments } = usePayments();
  // The tour is read with the registration, so its payments switch is current.
  const paymentsEnabled = data ? paymentsEnabledFor(data.tour) : undefined;
  // A payment can change the application status (Tour fee paid).
  const { pay, busyKey } = useStartPayment(useCallback(() => void reload(), [reload]));

  useFocusEffect(useCallback(() => {
    void refreshTourPayments(tourId);
  }, [refreshTourPayments, tourId]));

  const onRefresh = () => {
    void refreshTourPayments(tourId);
    refresh();
  };

  const payActivity = (item: TimelineItem) => {
    if (!data?.event || !data.occurrence) return;
    const { activityId } = item.activity;
    const orderId = item.payment && ordersFor(tourId).find((order) => (
      order.occurrenceId === data.occurrence?.occurrenceId && order.activityId === activityId
    ))?.orderId;
    void pay(activityId, orderId
      ? { tourId, orderId }
      : {
        tourId,
        activity: { eventId: data.event.eventId, occurrenceId: data.occurrence.occurrenceId, activityId },
      });
  };

  const checkStatus = (item: TimelineItem) => {
    const orderId = item.payment?.badge?.orderId;
    if (orderId) appNavigation.navigate('PaymentStatus', { tourId, orderId });
  };

  /** Records the activity, then refreshes. Resolves to whether it was recorded. */
  const record = async (
    item: TimelineItem,
    payload: ActivityInputValues,
    outcome?: 'OPTED_OUT',
  ): Promise<boolean> => {
    if (!data?.event || !data.occurrence) return false;
    const { eventId } = data.event;
    const { occurrenceId } = data.occurrence;
    setBusy(true);
    try {
      requireData(await submitSelfEventRecord(
        tourId,
        eventId,
        occurrenceId,
        {
          ...buildSelfRecordRequest(item.activity.activityId, payload),
          ...(outcome ? { outcome } : {}),
        },
      ));
      await reload();
      return true;
    } catch (actionError) {
      logger.warn(TAG, `Activity ${item.activity.activityId} failed for tour ${tourId}`, actionError);
      Alert.alert('Registration', registrationErrorMessage(
        actionError,
        'The change could not be saved. Please try again.',
      ));
      await reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = (item: TimelineItem, payload: ActivityInputValues): Promise<boolean> => {
    if (item.action !== 'withdraw') return record(item, payload);
    return new Promise((resolve) => {
      Alert.alert(
        'Withdraw from this tour?',
        'This cannot be undone. You will not be able to pre-register for this tour again.',
        [
          { text: 'Keep registration', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Withdraw', style: 'destructive', onPress: () => void record(item, payload).then(resolve) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  };

  const confirmOptOut = (item: TimelineItem) => {
    Alert.alert(
      `Opt out of ${item.activity.name}?`,
      'To undo this, contact the organizers.',
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Opt out', style: 'destructive', onPress: () => void record(item, {}, 'OPTED_OUT') },
      ],
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingSpinner message="Loading your registration..." />
      </SafeAreaView>
    );
  }

  const application = data?.application;
  const badge = application
    ? getApplicantStatusPresentation(application.status, application.statusLabel)
    : null;
  const timeline = data?.event && application
    ? buildRegistrationTimeline({
      tourStatus: data.tour.status,
      event: data.event,
      occurrence: data.occurrence,
      records: data.records,
      application,
      orders: ordersFor(tourId),
      paymentsEnabled: paymentsEnabled === true,
    })
    : [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {data ? <Text style={styles.title}>{data.tour.name}</Text> : null}

        {data && !application ? (
          <>
            <Text style={styles.meta}>You have not pre-registered for this tour.</Text>
            <View style={styles.form}>
              <Button
                title="View tour"
                onPress={() => navigation.navigate('RegistrationTourDetails', { tourId, eventId: requestedEventId })}
              />
            </View>
          </>
        ) : null}

        {data && application && badge ? (
          <>
            <Card style={styles.card}>
              <StatusBadge status={badge.label} color={badge.color} />
              <Text style={styles.idLine}>Pre-registration ID: {application.preRegistrationId}</Text>
              {application.riderId ? (
                <>
                  <Text style={styles.idLine}>Rider ID: {application.riderId}</Text>
                  {data.tour.status === TourStatus.OPEN ? (
                    <Text style={styles.meta}>Until it starts, this tour is under Upcoming Tours on the Tour screen.</Text>
                  ) : null}
                </>
              ) : null}
            </Card>
            {data.event ? (
              <Card style={styles.card}>
                <RegistrationEventDetails event={data.event} occurrence={data.occurrence} />
              </Card>
            ) : null}
            {timeline.map((item) => (
              <ActivityCard
                key={item.activity.activityId}
                item={item}
                participantId={application.preRegistrationId}
                participantIdExample={getParticipantIdExample(data.tour.idSequenceConfig?.PRE_REGISTRATION)}
                busy={busy || busyKey !== null}
                onSubmit={submit}
                paying={busyKey === item.activity.activityId}
                paymentsEnabled={paymentsEnabled}
                onPay={() => payActivity(item)}
                onCheckStatus={() => checkStatus(item)}
                onOptOut={() => confirmOptOut(item)}
              />
            ))}
          </>
        ) : null}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 30 },
  title: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 12 },
  card: { marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  activityName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', flex: 1 },
  idLine: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '600', marginTop: 8 },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  submitted: { color: COLORS.textPrimary, fontSize: 14, marginTop: 6 },
  paid: { alignSelf: 'flex-start', color: COLORS.success, fontSize: 12, fontWeight: '700', marginTop: 4 },
  form: { marginTop: 12 },
  buttons: { gap: 8 },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 8 },
});

export default MyRegistrationScreen;
