import { TourStatus } from '../../src/types/tour';
import {
  getTourStatusPresentation,
  isCancelledTour,
  isPastTour,
  isUpcomingTour,
} from '../../src/utils/tourStatus';

it('has a label and colour for every status, and tolerates an unknown one', () => {
  Object.values(TourStatus).forEach((status) => {
    expect(getTourStatusPresentation(status)).toEqual({
      label: expect.any(String), color: expect.any(String),
    });
  });
  expect(getTourStatusPresentation('POSTPONED').label).toBe('POSTPONED');
});

it('treats OPEN as upcoming, and only COMPLETED and ARCHIVED as past', () => {
  const statuses = Object.values(TourStatus);
  expect(statuses.filter((status) => isUpcomingTour({ status }))).toEqual([TourStatus.OPEN]);
  expect(statuses.filter((status) => isPastTour({ status })))
    .toEqual([TourStatus.COMPLETED, TourStatus.ARCHIVED]);
});

it('recognises a cancelled tour before and after it is archived', () => {
  expect(isCancelledTour({ status: TourStatus.CANCELLED })).toBe(true);
  expect(isCancelledTour({ status: TourStatus.ARCHIVED, description: 'Coastal tour - CANCELLED TOUR' })).toBe(true);
  expect(isCancelledTour({ status: TourStatus.ARCHIVED, description: 'Coastal tour' })).toBe(false);
  expect(isCancelledTour({ status: TourStatus.ARCHIVED })).toBe(false);
});
