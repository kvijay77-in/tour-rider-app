/**
 * Custom drawer content with the current tour context and an explicit
 * sign-out action.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  DrawerContentScrollView,
  DrawerItem,
  DrawerItemList,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../hooks/useAuth';
import { useTour } from '../hooks/useTour';
import { COLORS } from '../constants';
import { isUpcomingTour } from '../utils/tourStatus';

export function DrawerContent(props: DrawerContentComponentProps) {
  const { logout } = useAuth();
  const { activeTour } = useTour();
  const insets = useSafeAreaInsets();
  const isOpenTour = Boolean(activeTour && isUpcomingTour(activeTour));

  return (
    <View style={styles.container}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top, paddingBottom: 8 },
        ]}
      >
        {activeTour ? (
          <View
            style={styles.tourHeader}
            accessibilityLabel={`Current tour: ${activeTour.name}${isOpenTour ? ', open for registration' : ''}`}
          >
            <Text style={styles.tourHeaderLabel}>Current tour</Text>
            <Text style={styles.tourHeaderName} numberOfLines={2}>{activeTour.name}</Text>
            {isOpenTour ? <Text style={styles.tourHeaderStatus}>Open for registration</Text> : null}
          </View>
        ) : null}
        <DrawerItemList {...props} />
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <DrawerItem
          label="Sign Out"
          onPress={logout}
          icon={({ color, size }) => (
            <Ionicons name="log-out-outline" size={size} color={color} />
          )}
          labelStyle={styles.signOutLabel}
          style={styles.signOutItem}
          activeTintColor={COLORS.danger}
          inactiveTintColor={COLORS.danger}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  tourHeader: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tourHeaderLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
  tourHeaderName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  tourHeaderStatus: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  signOutItem: {
    marginTop: 0,
  },
  signOutLabel: {
    fontWeight: '700',
  },
});

export default DrawerContent;
