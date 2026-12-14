/**
 * Stand-in for a UPI app, used only when the backend's session says
 * `provider = mock`. No money moves.
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { COLORS } from '../../../../constants';
import { Button, type ButtonProps } from '../../../../components/common/Button';
import { formatPaise } from '../../../../utils/paymentPresentation';
import type { MockPaymentOutcome } from '../../../../types/payment';
import type { AppStackParamList } from '../../../../types/navigation';
import { completeMockPayment } from './mockLauncher';

const CHOICES: Array<{
  outcome: MockPaymentOutcome;
  title: string;
  accessibilityLabel: string;
  variant: ButtonProps['variant'];
}> = [
  { outcome: 'SUCCESS', title: 'Success', accessibilityLabel: 'Simulate a successful payment', variant: 'primary' },
  { outcome: 'FAILURE', title: 'Failure', accessibilityLabel: 'Simulate a declined payment', variant: 'secondary' },
  { outcome: 'PENDING', title: 'Pending', accessibilityLabel: 'Simulate a pending payment', variant: 'secondary' },
  { outcome: 'CANCEL', title: 'Cancel', accessibilityLabel: 'Simulate cancelling the payment', variant: 'secondary' },
  { outcome: 'TIMEOUT', title: 'Timeout', accessibilityLabel: 'Simulate a timed out payment', variant: 'secondary' },
];

type Props = NativeStackScreenProps<AppStackParamList, 'MockUpiApp'>;

export function MockUpiAppScreen({ navigation, route }: Props) {
  const { launchId, merchantDisplayName, title, amountPaise } = route.params;
  const closedLaunchRef = useRef<number | null>(null);

  // Leaving without a choice (Android back, sign-out) also ends the launch.
  useEffect(() => () => completeMockPayment(launchId, null), [launchId]);

  const close = useCallback((choice: MockPaymentOutcome | null) => {
    // A second tap during the closing animation must not go back twice.
    if (closedLaunchRef.current === launchId) return;
    closedLaunchRef.current = launchId;
    completeMockPayment(launchId, choice);
    navigation.goBack();
  }, [launchId, navigation]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          style={styles.close}
          onPress={() => close(null)}
          accessibilityRole="button"
          accessibilityLabel="Close without choosing"
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>

        <View style={styles.mockBanner}>
          <Text style={styles.mockText}>MOCK – no real money</Text>
        </View>
        <Text style={styles.heading} accessibilityRole="header">Mock UPI app</Text>

        <View style={styles.summary}>
          <Text style={styles.label}>Paying</Text>
          <Text style={styles.payee}>{merchantDisplayName}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.amount}>{formatPaise(amountPaise)}</Text>
        </View>

        <Text style={styles.label}>Choose how the payment ends</Text>
        {CHOICES.map((choice) => (
          <View key={choice.outcome} style={styles.choice}>
            <Button
              title={choice.title}
              accessibilityLabel={choice.accessibilityLabel}
              variant={choice.variant}
              onPress={() => close(choice.outcome)}
            />
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, flexGrow: 1 },
  close: { alignSelf: 'flex-end', minHeight: 44, minWidth: 44, justifyContent: 'center' },
  closeText: { color: COLORS.primary, fontSize: 16, fontWeight: '600' },
  mockBanner: { backgroundColor: COLORS.warning, borderRadius: 8, padding: 10, alignItems: 'center' },
  mockText: { color: COLORS.black, fontSize: 16, fontWeight: '800' },
  heading: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '700', textAlign: 'center', marginVertical: 16 },
  summary: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  label: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 6 },
  payee: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  title: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 4 },
  amount: { color: COLORS.textPrimary, fontSize: 30, fontWeight: '800', marginTop: 10 },
  choice: { marginTop: 10 },
});
