/** Event list and event details stack nested in the active drawer. */

import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DrawerActions } from '@react-navigation/native';

import { COLORS } from '../constants';
import { EventsScreen } from '../screens/events/EventsScreen';
import { EventDetailsScreen } from '../screens/events/EventDetailsScreen';
import { PastToursScreen } from '../screens/events/PastToursScreen';
import { TourEventsScreen } from '../screens/events/TourEventsScreen';
import { UpcomingToursScreen } from '../screens/events/UpcomingToursScreen';
import { MyRegistrationScreen } from '../screens/tour/MyRegistrationScreen';
import { TourDetailsScreen } from '../screens/tour/TourDetailsScreen';
import { TourRegistrationScreen } from '../screens/tour/TourRegistrationScreen';
import type { EventsStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<EventsStackParamList>();

export function EventsStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="EventsList"
        component={EventsScreen}
        options={({ navigation }) => ({
          title: 'Events',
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
        name="EventDetails"
        component={EventDetailsScreen}
        options={{ title: 'Event details' }}
      />
      <Stack.Screen
        name="UpcomingTours"
        component={UpcomingToursScreen}
        options={{ title: 'Upcoming tours' }}
      />
      <Stack.Screen
        name="PastTours"
        component={PastToursScreen}
        options={{ title: 'Past tours' }}
      />
      <Stack.Screen
        name="TourEvents"
        component={TourEventsScreen}
        options={({ route }) => ({ title: route.params.scope === 'past' ? 'Past events' : 'Tour events' })}
      />
      {/*
        Also in the Join a Tour stack; opened from here, Back returns to Events.
        The screens replace "Event" with "Event - <name>" once the event is loaded.
      */}
      <Stack.Screen
        name="RegistrationTourDetails"
        component={TourDetailsScreen}
        options={{ title: 'Event' }}
      />
      <Stack.Screen
        name="PreRegister"
        component={TourRegistrationScreen}
        options={{ title: 'Pre-register' }}
      />
      <Stack.Screen
        name="MyRegistration"
        component={MyRegistrationScreen}
        options={{ title: 'Event' }}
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

export default EventsStackNavigator;