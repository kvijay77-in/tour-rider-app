/** The server's state of one payment, followed until it settles. */

import React, { useCallback } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button } from '../../components/common/Button';
import { PayButton } from '../../components/payments/PayButton';
import { PaymentAmount } from '../../components/payments/PaymentAmount';
import { RESUME_WARNING } from '../../components/payments/PaymentRows';
import { COLORS } from '../../constants';
import { useOrderStatus } from '../../hooks/useOrderStatus';
import { useStartPayment } from '../../hooks/useStartPayment';
import { useTourPaymentSwitch } from '../../hooks/useTourPaymentSwitch';
import { getPaymentStatusView } from '../../utils/paymentPresentation';
import type { AppStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<AppStackParamList, 'PaymentStatus'>;

export function PaymentStatusScreen({ navigation, route }: Props) {
  const { tourId, orderId } = route.params;
  const { order, timedOut, unavailable, restart } = useOrderStatus(tourId, orderId);
  const { enabledFor, reload: reloadSwitch } = useTourPaymentSwitch([tourId]);
  const { pay, busyKey } = useStartPayment(useCallback(() => {
    void reloadSwitch();
    restart();
  }, [reloadSwitch, restart]), { opensStatus: false });

  const view = order
    ? getPaymentStatusView(order, { paymentsEnabled: enabledFor(tourId) === true, timedOut })
    : null;
  const busy = busyKey !== null;
  const attempt = () => void pay(orderId, { tourId, orderId });
  // Without an order yet, polling either goes on, gave up, or cannot succeed.
  const waiting = view ? view.phase === 'checking' : !timedOut && !unavailable;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        {order ? (
          <View style={styles.summary}>
            <Text style={styles.orderTitle}>{order.title}</Text>
            <PaymentAmount amountPaise={order.amountPaise} large />
          </View>
        ) : null}

        {waiting ? <ActivityIndicator size="large" color={COLORS.primary} /> : null}
        <View accessibilityLiveRegion="polite">
          <Text style={styles.title} accessibilityRole="header">
            {view?.title ?? (unavailable ? 'Payment unavailable' : timedOut ? 'Status unknown' : 'Checking your payment')}
          </Text>
          <Text style={styles.message}>
            {view?.message ?? (unavailable
              ? 'This payment could not be found.'
              : timedOut ? 'The payment could not be checked. Check your connection and try again.' : '')}
          </Text>
        </View>

        <View style={styles.actions}>
          {view?.canResume ? (
            <>
              <Text style={styles.warning}>{RESUME_WARNING}</Text>
              <Button title="Resume payment" onPress={attempt} loading={busy} />
            </>
          ) : null}
          {view?.canRetry && order ? (
            <PayButton
              amountPaise={order.amountPaise}
              retry={view.phase === 'failed'}
              busy={busy}
              onPress={attempt}
            />
          ) : null}
          {timedOut ? <Button title="Check again" variant="secondary" onPress={restart} disabled={busy} /> : null}
          {view?.phase === 'paid' ? (
            <Button
              title="View receipt"
              variant="secondary"
              onPress={() => navigation.navigate('PaymentReceipt', { tourId, orderId })}
            />
          ) : null}
          <Button title="Done" variant="secondary" onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, flexGrow: 1, justifyContent: 'center' },
  summary: { alignItems: 'center', marginBottom: 24 },
  orderTitle: { color: COLORS.textSecondary, fontSize: 16, textAlign: 'center', marginBottom: 6 },
  title: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 16 },
  message: { color: COLORS.textSecondary, fontSize: 15, textAlign: 'center', marginTop: 8 },
  warning: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center' },
  actions: { marginTop: 28, gap: 10 },
});

export default PaymentStatusScreen;
