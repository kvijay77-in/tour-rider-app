/** Rows of the Payments screen: something due, and a past payment. */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { PayButton } from './PayButton';
import { PaymentAmount } from './PaymentAmount';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { COLORS } from '../../constants';
import { formatDateTime } from '../../utils/dateFormatter';
import {
  DESK_MESSAGE,
  formatPaise,
  getOrderStatusPresentation,
  type DueItem,
} from '../../utils/paymentPresentation';
import type { PaymentOrder } from '../../types/payment';

export const RESUME_WARNING = 'Resume only if you did not complete the payment in your UPI app.';

interface DueRowProps {
  item: DueItem;
  showTour: boolean;
  /** This row's payment is being started. */
  busy: boolean;
  /** Some payment is being started. */
  locked: boolean;
  onPay: () => void;
  onCheckStatus: () => void;
}

export function DueRow({ item, showTour, busy, locked, onPay, onCheckStatus }: DueRowProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{item.title}</Text>
        <PaymentAmount amountPaise={item.amountPaise} />
      </View>
      {showTour ? <Text style={styles.meta}>{item.tourName ?? item.tourId}</Text> : null}
      {item.description ? <Text style={styles.meta}>{item.description}</Text> : null}
      {item.expiresAt ? <Text style={styles.meta}>{`Pay by ${formatDateTime(item.expiresAt)}`}</Text> : null}

      {item.action === 'pay' || item.action === 'retry' ? (
        <View style={styles.action}>
          {item.action === 'retry' ? <Text style={styles.failed}>The last payment failed.</Text> : null}
          <PayButton
            amountPaise={item.amountPaise}
            retry={item.action === 'retry'}
            busy={busy}
            disabled={locked && !busy}
            onPress={onPay}
          />
        </View>
      ) : null}
      {item.action === 'pending' ? (
        <View style={styles.action}>
          <Text style={styles.pending}>Payment pending</Text>
          <Button title="Check status" variant="secondary" onPress={onCheckStatus} disabled={locked} />
          {item.canResume ? (
            <>
              <Text style={styles.meta}>{RESUME_WARNING}</Text>
              <Button title="Resume payment" onPress={onPay} loading={busy} disabled={locked && !busy} />
            </>
          ) : null}
        </View>
      ) : null}
      {item.action === 'desk' ? <Text style={styles.desk}>{DESK_MESSAGE}</Text> : null}
    </Card>
  );
}

export function HistoryRow({ order, showTour, onPress }: {
  order: PaymentOrder;
  showTour: boolean;
  onPress: () => void;
}) {
  const date = formatDateTime(order.paidAt ?? order.createdAt);
  const tour = showTour ? order.tourName ?? order.tourId : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${order.title}, ${formatPaise(order.amountPaise)}, ${getOrderStatusPresentation(order).label}, ${date}${tour ? `, ${tour}` : ''}`}
      accessibilityHint="Opens the receipt"
    >
      <Card style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>{order.title}</Text>
          <PaymentAmount amountPaise={order.amountPaise} />
        </View>
        {tour ? <Text style={styles.meta}>{tour}</Text> : null}
        <View style={styles.footer}>
          <Text style={styles.meta}>{date}</Text>
          <PaymentStatusBadge order={order} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, color: COLORS.textPrimary, fontSize: 16, fontWeight: '600' },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  action: { marginTop: 10, gap: 8 },
  failed: { color: COLORS.danger, fontSize: 13 },
  pending: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  desk: { color: COLORS.textPrimary, fontSize: 14, marginTop: 10 },
});
