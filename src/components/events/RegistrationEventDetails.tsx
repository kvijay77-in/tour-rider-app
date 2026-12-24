/** A registration event's details, shown whether or not the rider has pre-registered. */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS } from '../../constants';
import { formatEventDateRange } from '../../utils/eventPresentation';
import type { EventBootstrapOccurrence, EventDefinition } from '../../types/event';

export interface RegistrationEventDetailsProps {
  event: EventDefinition;
  /** Supplies the activity dates that apply to the rider. */
  occurrence: EventBootstrapOccurrence | null;
  /** Lists the activities, read-only. My registration has its own activity cards. */
  showActivities?: boolean;
}

export function RegistrationEventDetails({
  event,
  occurrence,
  showActivities = false,
}: RegistrationEventDetailsProps) {
  const dates = formatEventDateRange(event.startDate, event.endDate);
  const activities = showActivities
    ? event.activities
      .filter((activity) => activity.enabled !== false)
      .sort((left, right) => left.sequenceNo - right.sequenceNo)
    : [];

  return (
    <View>
      <Text style={styles.name}>{event.eventName}</Text>
      <Text style={styles.meta}>{event.eventType} · {event.location}</Text>
      {dates ? <Text style={styles.meta}>{dates}</Text> : null}
      {activities.map((activity) => {
        const permission = occurrence?.activitySelfService
          ?.find((item) => item.activityId === activity.activityId);
        const activityDates = formatEventDateRange(
          permission?.opensOn ?? activity.opensOn,
          permission?.closesOn ?? activity.closesOn,
        );
        return (
          <View key={activity.activityId} style={styles.activity}>
            <Text style={styles.activityName}>{activity.name}</Text>
            {activityDates ? <Text style={styles.meta}>{activityDates}</Text> : null}
            {activity.notes ? <Text style={styles.meta}>{activity.notes}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  meta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  activity: { borderTopWidth: 1, borderTopColor: COLORS.borderLight, marginTop: 10, paddingTop: 10 },
  activityName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
});

export default RegistrationEventDetails;
