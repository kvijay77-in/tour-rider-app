import React from 'react';

import { isPastTour } from '../../utils/tourStatus';
import { RiderTourList } from './RiderTourList';

/** Tours the rider took part in that are over. */
export function PastToursScreen() {
  return <RiderTourList include={isPastTour} emptyText="No past tours." />;
}

export default PastToursScreen;
