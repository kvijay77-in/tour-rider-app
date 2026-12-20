/**
 * Persistent strip naming the environment above every screen: DEV (orange) or
 * TEST (red).
 *
 * Wraps the app content. When there is a label it renders a strip in the top
 * safe area and a nested SafeAreaProvider so screens below measure their insets
 * from under the strip. In Production (including store-reviewer sessions), or
 * with EXPO_PUBLIC_ENV_BANNER=off, it renders the children unchanged.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS } from '../../constants';
import { getEnvBannerLabel, type EnvBannerLabel } from '../../config/appVariant';

interface EnvBannerProps {
  children: React.ReactNode;
}

function EnvStrip({ label }: { label: EnvBannerLabel }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.strip, label === 'TEST' ? styles.test : styles.dev, { paddingTop: insets.top }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${label} app. Data here is ${label.toLowerCase()} data, not the live tour.`}
    >
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

export function EnvBanner({ children }: EnvBannerProps) {
  const label = getEnvBannerLabel();
  if (!label) {
    return <>{children}</>;
  }

  return (
    <View style={styles.root}>
      <EnvStrip label={label} />
      <SafeAreaProvider style={styles.content}>{children}</SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  strip: {
    alignItems: 'center',
  },
  dev: {
    backgroundColor: COLORS.warning,
  },
  test: {
    backgroundColor: COLORS.danger,
  },
  text: {
    color: COLORS.black,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    paddingVertical: 2,
  },
  content: {
    flex: 1,
  },
});

export default EnvBanner;
