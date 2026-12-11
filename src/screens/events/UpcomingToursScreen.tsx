import React from 'react';

import { isUpcomingTour } from '../../utils/tourStatus';
import { RiderTourList } from './RiderTourList';

/** Tours the rider has a Rider ID for that have not started. */
export function UpcomingToursScreen() {
  return <RiderTourList include={isUpcomingTour} emptyText="No upcoming tours." />;
}

export default UpcomingToursScreen;
