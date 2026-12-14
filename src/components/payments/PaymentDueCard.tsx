/** Summary of what is due, for Home. Opens Payments. Nothing when nothing is due. */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../common/Card';
import { PaymentAmount } from './PaymentAmount';
import { COLORS } from '../../constants';
import type { DueItem } from '../../utils/paymentPresentation';

const SHOWN = 3;

export function PaymentDueCard({ items, onPress }: { items: DueItem[]; onPress: () => void }) {
  if (items.length === 0) return null;
  const more = items.length - SHOWN;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint="Opens Payments">
      <Card style={styles.card}>
        <Text style={styles.heading}>Payment due</Text>
        {items.slice(0, SHOWN).map((item) => (
          <View key={item.key} style={styles.row}>
            <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
            <PaymentAmount amountPaise={item.amountPaise} />
          </View>
        ))}
        {more > 0 ? <Text style={styles.more}>{`and ${more} more`}</Text> : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderLeftWidth: 4, borderLeftColor: COLORS.warning },
  heading: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  title: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  more: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
});
