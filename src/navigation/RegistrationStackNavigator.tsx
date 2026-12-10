/**
 * "Join a Tour" stack nested in the drawer. Screens work by `tourId` and do not
 * depend on the tour context, since tours open for registration are not active.
 */

import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DrawerActions } from '@react-navigation/native';

import { COLORS } from '../constants';
import { MyRegistrationScreen } from '../screens/tour/MyRegistrationScreen';
import { TourDetailsScreen } from '../screens/tour/TourDetailsScreen';
import { TourListScreen } from '../screens/tour/TourListScreen';
import { TourRegistrationScreen } from '../screens/tour/TourRegistrationScreen';
import type { RegistrationStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RegistrationStackParamList>();

export function RegistrationStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="OpenTours"
        component={TourListScreen}
        options={({ navigation }) => ({
          title: 'Join a Tour',
          headerLeft: () => (
            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}
              accessibilityRole="button"
              accessibilityLabel="Open navigation menu"
            >
              <Ionicons name="menu" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          ),
        })}
      />
      <Stack.Screen
        name="RegistrationTourDetails"
        component={TourDetailsScreen}
        options={{ title: 'Tour details' }}
      />
      <Stack.Screen
        name="PreRegister"
        component={TourRegistrationScreen}
        options={{ title: 'Pre-register' }}
      />
      <Stack.Screen
        name="MyRegistration"
        component={MyRegistrationScreen}
        options={{ title: 'My registration' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  menuButton: {
    paddingVertical: 4,
    paddingRight: 8,
  },
});

export default RegistrationStackNavigator;
