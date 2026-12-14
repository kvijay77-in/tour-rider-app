/** An amount in rupees, from paise. */

import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { COLORS } from '../../constants';
import { formatPaise } from '../../utils/paymentPresentation';

export function PaymentAmount({ amountPaise, large = false }: { amountPaise: number; large?: boolean }) {
  return <Text style={[styles.amount, large ? styles.large : null]}>{formatPaise(amountPaise)}</Text>;
}

const styles = StyleSheet.create({
  amount: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  large: { fontSize: 30, fontWeight: '800' },
});
