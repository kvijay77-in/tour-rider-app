/**
 * Visual stage progress indicator — horizontal line with colour-coded stage dots.
 *
 * Colours:
 *  - Green  = checked in
 *  - Gray   = not checked in / not reached yet (including the next expected stage)
 *  - Red    = quit riding (ended the ride midway)
 *  - Blue   = not riding
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { COLORS, CHECK_IN_STATUS_COLORS } from '../../constants';
import type { Stage, CheckIn } from '../../types';
import { CheckInStatus } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface StageIndicatorProps {
  /** Ordered list of stages for the ride */
  stages: Stage[];
  /** Check-in records for the rider on this ride */
  checkIns: CheckIn[];
  /** Overall check-in status for the rider */
  checkInStatus: CheckInStatus;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map a resolved per-stage status to a dot colour. */
function getDotColor(stageStatus: 'checked' | 'current' | 'upcoming', overallStatus: CheckInStatus): string {
  if (overallStatus === CheckInStatus.QUIT_RIDING) return CHECK_IN_STATUS_COLORS.quitRiding;
  if (overallStatus === CheckInStatus.NOT_RIDING) return CHECK_IN_STATUS_COLORS.notRiding;

  switch (stageStatus) {
    case 'checked':
      return CHECK_IN_STATUS_COLORS.checkedIn;
    case 'current':
    case 'upcoming':
    default:
      return CHECK_IN_STATUS_COLORS.notCheckedIn;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function StageIndicatorInner({ stages, checkIns, checkInStatus }: StageIndicatorProps) {
  const checkedStageIds = new Set(checkIns.map((c) => c.stageId));

  // Determine per-stage visual status
  let foundCurrent = false;
  const stageStatuses = stages.map((stage) => {
    if (checkedStageIds.has(stage.stageId)) return 'checked' as const;
    if (!foundCurrent) {
      foundCurrent = true;
      return 'current' as const;
    }
    return 'upcoming' as const;
  });

  return (
    <View style={styles.container} accessibilityRole="progressbar">
      {stages.map((stage, index) => {
        const status = stageStatuses[index];
        const dotColor = getDotColor(status, checkInStatus);
        const isFirst = index === 0;
        const isLast = index === stages.length - 1;
        // A connector is green only when both stages it joins are checked in.
        const isChecked = (i: number) => stageStatuses[i] === 'checked';
        const segmentColor = (checked: boolean) =>
          checked ? CHECK_IN_STATUS_COLORS.checkedIn : COLORS.gray[200];

        return (
          <View key={stage.stageId} style={styles.stageItem}>
            {/* Each cell draws half of the connector on either side of its centred dot,
                so the segments meet at cell boundaries and the line is continuous. */}
            <View style={styles.dotRow}>
              <View
                style={[
                  styles.line,
                  isFirst
                    ? styles.lineHidden
                    : { backgroundColor: segmentColor(isChecked(index - 1) && isChecked(index)) },
                ]}
              />
              <View style={[styles.dot, { backgroundColor: dotColor }]} />
              <View
                style={[
                  styles.line,
                  isLast ? styles.lineHidden : { backgroundColor: segmentColor(isChecked(index) && isChecked(index + 1)) },
                ]}
              />
            </View>
            <Text style={styles.stageLabel} numberOfLines={1}>
              {stage.name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export const StageIndicator = React.memo(StageIndicatorInner);

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
  },
  stageItem: {
    flex: 1,
    alignItems: 'center',
  },
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  line: {
    flex: 1,
    height: 3,
  },
  lineHidden: {
    backgroundColor: 'transparent',
  },
  stageLabel: {
    marginTop: 4,
    fontSize: 10,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});

export default StageIndicator;

