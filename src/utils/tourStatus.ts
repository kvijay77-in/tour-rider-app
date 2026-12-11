/** How the app labels and groups tours by status. */

import { COLORS } from '../constants/colors';
import { TourStatus, type Tour } from '../types/tour';

/** The backend appends this to the description when it archives a cancelled tour. */
const CANCELLED_TOUR_MARKER = 'CANCELLED TOUR';

const STATUS_PRESENTATION: Record<TourStatus, { label: string; color: string }> = {
  [TourStatus.PLANNING]: { label: 'Planning', color: COLORS.gray[400] },
  [TourStatus.PROVISIONING]: { label: 'Provisioning', color: COLORS.info },
  [TourStatus.OPEN]: { label: 'Open', color: COLORS.primary },
  [TourStatus.ACTIVE]: { label: 'Active', color: COLORS.success },
  [TourStatus.COMPLETED]: { label: 'Completed', color: COLORS.secondary },
  [TourStatus.ARCHIVED]: { label: 'Archived', color: COLORS.gray[500] },
  [TourStatus.CANCELLED]: { label: 'Cancelled', color: COLORS.danger },
};

/** A status this app version does not know is shown as received. */
export function getTourStatusPresentation(status: string): { label: string; color: string } {
  return STATUS_PRESENTATION[status as TourStatus] ?? { label: status, color: COLORS.gray[500] };
}

export function isUpcomingTour(tour: Pick<Tour, 'status'>): boolean {
  return tour.status === TourStatus.OPEN;
}

/** ACTIVE and OPEN tours can be the tour context. */
export function isContextTourStatus(status: string | undefined): boolean {
  return status === TourStatus.ACTIVE || status === TourStatus.OPEN;
}

export function isPastTour(tour: Pick<Tour, 'status'>): boolean {
  return tour.status === TourStatus.COMPLETED || tour.status === TourStatus.ARCHIVED;
}

export function isCancelledTour(tour: Pick<Tour, 'status' | 'description'>): boolean {
  if (tour.status === TourStatus.CANCELLED) return true;
  return tour.status === TourStatus.ARCHIVED
    && (tour.description ?? '').includes(CANCELLED_TOUR_MARKER);
}

/** Soonest first. */
export function sortUpcomingTours(tours: Tour[]): Tour[] {
  return [...tours].sort((left, right) => (
    (left.startDate ?? '').localeCompare(right.startDate ?? '')
    || (left.name ?? '').localeCompare(right.name ?? '')
  ));
}
