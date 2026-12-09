import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../../constants';
import type { EventDefinition } from '../../types/event';

type Props = { event: EventDefinition; onPress: () => void };

export function EventRow({ event, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.eventName}, ${event.eventType}, ${event.location}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      <View style={styles.copy}>
        <Text style={styles.name}>{event.eventName}</Text>
        <Text style={styles.meta}>{event.eventType} · {event.location}</Text>
      </View>
      <View style={styles.trailing}>
        <Text style={styles.tag}>
          {event.registrationEnabled ? 'Registration required' : 'Registration not required'}
        </Text>
        <Text style={styles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

/** A tappable text row used for "past events" style links. */
export function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed ? styles.pressed : null]}
    >
      <Text style={styles.linkText}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  copy: { flex: 1, marginRight: 8 },
  name: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  trailing: { alignItems: 'flex-end', maxWidth: '43%' },
  tag: { color: COLORS.textSecondary, fontSize: 11, textAlign: 'right' },
  chevron: { color: COLORS.textDisabled, fontSize: 22, lineHeight: 23 },
  link: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginTop: 8,
  },
  linkText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
