/** Receipt of one payment, read from the server each time. */

import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PaymentAmount } from '../../components/payments/PaymentAmount';
import { PaymentStatusBadge } from '../../components/payments/PaymentStatusBadge';
import { COLORS } from '../../constants';
import { getOrder } from '../../services/api/paymentsApi';
import { getTourDetails } from '../../services/api/tourApi';
import { formatDateTime } from '../../utils/dateFormatter';
import { logger } from '../../utils/logger';
import { getServerErrorMessage } from '../../utils/requestErrorPresentation';
import { formatPaise } from '../../utils/paymentPresentation';
import type { PaymentOrder } from '../../types/payment';
import type { AppStackParamList } from '../../types/navigation';

const TAG = 'PaymentReceiptScreen';

const REFUND_LABELS = { REQUESTED: 'Requested', PENDING: 'Pending', SUCCESS: 'Refunded', FAILED: 'Failed' };

type Props = NativeStackScreenProps<AppStackParamList, 'PaymentReceipt'>;

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row} accessible>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} selectable>{value}</Text>
    </View>
  );
}

export function PaymentReceiptScreen({ navigation, route }: Props) {
  const { tourId, orderId } = route.params;
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [tourName, setTourName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError(null);
    try {
      const [response, tourResponse] = await Promise.all([
        getOrder(tourId, orderId),
        // The receipt stands without the tour's name (a tour can be hidden).
        getTourDetails(tourId).catch(() => null),
      ]);
      if (requestId !== requestIdRef.current) return;
      if (!response.success || !response.data) throw new Error(response.error?.message);
      setOrder(response.data.order);
      setTourName(tourResponse?.data?.name ?? null);
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      logger.warn(TAG, `Unable to load receipt of order ${orderId}`, loadError);
      setError(getServerErrorMessage(loadError) ?? 'The receipt could not be loaded. Please try again.');
    }
  }, [orderId, tourId]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const current = order?.orderId === orderId ? order : null;
  const attempt = current?.latestAttempt;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading} accessibilityRole="header">Receipt</Text>
        {error ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
            <Button title="Try again" variant="secondary" onPress={() => void load()} />
          </>
        ) : null}
        {!current && !error ? <ActivityIndicator size="large" color={COLORS.primary} /> : null}
        {current ? (
          <Card style={styles.card}>
            <Text style={styles.title}>{current.title}</Text>
            <PaymentAmount amountPaise={current.amountPaise} large />
            <PaymentStatusBadge order={current} />
            <View style={styles.details}>
              <Detail label="Tour" value={tourName ?? current.tourId} />
              <Detail label="Date" value={formatDateTime(current.paidAt ?? current.createdAt)} />
              {attempt?.utr ? <Detail label="UPI reference (UTR)" value={attempt.utr} /> : null}
              {attempt?.maskedVpa ? <Detail label="Paid from" value={attempt.maskedVpa} /> : null}
            </View>
            {current.refunds.length > 0 ? (
              <View style={styles.details}>
                <Text style={styles.sectionTitle} accessibilityRole="header">Refunds</Text>
                {current.refunds.map((refund) => (
                  <Detail
                    key={refund.refundId}
                    label={`${REFUND_LABELS[refund.status]} · ${formatDateTime(refund.createdAt)}`}
                    value={formatPaise(refund.amountPaise)}
                  />
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}
        <View style={styles.actions}>
          <Button title="Done" variant="secondary" onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, flexGrow: 1 },
  heading: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 16 },
  card: { gap: 8 },
  title: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '600' },
  details: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, marginTop: 4 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  row: { paddingVertical: 4 },
  label: { color: COLORS.textSecondary, fontSize: 13 },
  value: { color: COLORS.textPrimary, fontSize: 15 },
  error: { color: COLORS.danger, fontSize: 14, marginBottom: 12 },
  actions: { marginTop: 20 },
});

export default PaymentReceiptScreen;
