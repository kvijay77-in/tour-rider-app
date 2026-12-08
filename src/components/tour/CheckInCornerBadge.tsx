/**
 * Floating corner tab shown on ride cards that opens the ride's check-in details.
 * Rides happening today get a pulsing "live" dot to draw extra attention.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '../../constants';

export interface CheckInCornerBadgeProps {
  onPress: () => void;
  /** True when the ride is today; adds a pulsing indicator. */
  isLive?: boolean;
  accessibilityLabel: string;
}

/** Width reserved at the bottom-right of a card so the badge never overlaps the card content. */
export const CHECK_IN_BADGE_CLEARANCE = 112;

function CheckInCornerBadgeInner({ onPress, isLive = false, accessibilityLabel }: CheckInCornerBadgeProps) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isLive) {
      return;
    }

    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();

    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [isLive, pulse]);

  const ringStyle = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
  };

  return (
    <TouchableOpacity
      style={styles.badge}
      activeOpacity={0.8}
      onPress={onPress}
      hitSlop={{ top: 8, left: 8, bottom: 0, right: 0 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {isLive ? (
        <View style={styles.liveWrap}>
          <Animated.View style={[styles.liveRing, ringStyle]} />
          <View style={styles.liveDot} />
        </View>
      ) : (
        <Ionicons name="checkmark-done" size={14} color={COLORS.white} />
      )}
      <Text style={styles.label}>Check-in</Text>
      <Ionicons name="chevron-forward" size={14} color={COLORS.white} />
    </TouchableOpacity>
  );
}

export const CheckInCornerBadge = React.memo(CheckInCornerBadgeInner);

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
    zIndex: 2,
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: 14,
    borderBottomRightRadius: 12,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: COLORS.white,
  },
  liveWrap: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.white,
  },
  liveRing: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.white,
  },
});
