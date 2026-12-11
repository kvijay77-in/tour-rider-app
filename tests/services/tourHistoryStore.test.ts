/**
 * Unit tests for historical tour cache helper logic.
 */

import { StageType } from '../../src/constants/stages';
import { RideStatus, type Ride } from '../../src/types/ride';
import { TourStatus, type Tour } from '../../src/types/tour';
import {
  cacheHistoricalTourRides,
  filterHistoricalTours,
  getCachedHistoricalTourRides,
  getCachedHistoricalTours,
  getHistoricalTourCacheRecord,
  sortRidesForDisplay,
  sortToursForDisplay,
  syncHistoricalTourCatalog,
} from '../../src/services/tourHistoryStore';

// An in-memory SQLite database behind the expo-sqlite calls the store makes.
jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  const db = new DatabaseSync(':memory:');
  return {
    openDatabaseAsync: async () => ({
      execAsync: async (sql: string) => { db.exec(sql); },
      runAsync: async (sql: string, ...params: unknown[]) => { db.prepare(sql).run(...params); },
      getAllAsync: async (sql: string, params: unknown[] = []) => db.prepare(sql).all(...params),
    }),
  };
});

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const baseTour = (overrides: Partial<Tour>): Tour => ({
  tourId: 'TOT-2026',
  name: 'Tour of Tamilnadu 2026',
  startDate: '2026-02-10',
  endDate: '2026-02-17',
  status: TourStatus.COMPLETED,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  ...overrides,
});

const baseRide = (overrides: Partial<Ride>): Ride => ({
  rideId: 'RIDE001',
  rideNo: 1,
  date: '2026-02-11',
  name: 'Day 1',
  startLocation: 'Chennai',
  finishLocation: 'Pondicherry',
  totalDistance: 120,
  stages: [
    {
      stageId: 'S000',
      stageNumber: 0,
      type: StageType.START,
      name: 'Start',
    },
  ],
  status: RideStatus.PLANNED,
  ...overrides,
});

describe('filterHistoricalTours', () => {
  it('keeps only completed and archived tours', () => {
    const tours = [
      baseTour({ tourId: 'OPEN-1', status: TourStatus.OPEN, startDate: '2026-04-01' }),
      baseTour({ tourId: 'ACTIVE-1', status: TourStatus.ACTIVE, startDate: '2026-03-01' }),
      baseTour({ tourId: 'HIST-1', status: TourStatus.COMPLETED, startDate: '2026-02-01' }),
      baseTour({ tourId: 'HIST-2', status: TourStatus.ARCHIVED, startDate: '2026-01-01' }),
    ];

    expect(filterHistoricalTours(tours)).toEqual([tours[2], tours[3]]);
  });
});

describe('syncHistoricalTourCatalog', () => {
  const rides = [baseRide({})];
  const completed = baseTour({ tourId: 'DONE' });

  it('adds new past tours, updates changed ones and keeps their saved rides', async () => {
    await syncHistoricalTourCatalog([completed]);
    await cacheHistoricalTourRides(completed, rides);

    await syncHistoricalTourCatalog([
      { ...completed, status: TourStatus.ARCHIVED },
      baseTour({ tourId: 'LATER', startDate: '2026-05-01' }),
    ]);

    expect((await getCachedHistoricalTours()).map((tour) => [tour.tourId, tour.status]))
      .toEqual([['LATER', 'COMPLETED'], ['DONE', 'ARCHIVED']]);
    expect((await getHistoricalTourCacheRecord('DONE'))?.ridesSynced).toBe(true);
    expect(await getCachedHistoricalTourRides('DONE')).toHaveLength(1);
  });

  it('removes tours the server no longer lists', async () => {
    await syncHistoricalTourCatalog([]);

    expect(await getCachedHistoricalTours()).toEqual([]);
    expect(await getCachedHistoricalTourRides('DONE')).toEqual([]);
  });

  it('discards rides saved before the tour was over', async () => {
    // Earlier app versions cached every tour that was not ACTIVE, including unfinished ones.
    const SQLite = jest.requireMock('expo-sqlite');
    const db = await SQLite.openDatabaseAsync();
    await db.runAsync(
      'INSERT INTO cached_tours (tourId, status, name, startDate, endDate, payload, ridesSynced) VALUES (?, ?, ?, ?, ?, ?, 1)',
      'WAS-PLANNING', 'PLANNING', 'Tour', '2026-02-10', '2026-02-17', '{}',
    );
    await db.runAsync(
      'INSERT INTO cached_tour_rides (tourId, rideId, date, rideNo, name, payload) VALUES (?, ?, ?, ?, ?, ?)',
      'WAS-PLANNING', 'OLD', '2026-02-11', 1, 'Old ride', JSON.stringify(rides[0]),
    );

    await syncHistoricalTourCatalog([baseTour({ tourId: 'WAS-PLANNING' })]);

    expect((await getHistoricalTourCacheRecord('WAS-PLANNING'))?.ridesSynced).toBe(false);
    expect(await getCachedHistoricalTourRides('WAS-PLANNING')).toEqual([]);
  });
});

describe('sortToursForDisplay', () => {
  it('keeps the active tour first and sorts historical tours by recency', () => {
    const tours = [
      baseTour({ tourId: 'HIST-OLD', status: TourStatus.ARCHIVED, startDate: '2025-01-01' }),
      baseTour({ tourId: 'HIST-NEW', status: TourStatus.COMPLETED, startDate: '2026-02-01' }),
      baseTour({ tourId: 'ACTIVE-1', status: TourStatus.ACTIVE, startDate: '2026-03-01' }),
    ];

    expect(sortToursForDisplay(tours).map((tour) => tour.tourId)).toEqual([
      'ACTIVE-1',
      'HIST-NEW',
      'HIST-OLD',
    ]);
  });
});

describe('sortRidesForDisplay', () => {
  it('sorts rides by date and then ride number', () => {
    const rides = [
      baseRide({ rideId: 'RIDE002', date: '2026-02-12', rideNo: 2 }),
      baseRide({ rideId: 'RIDE001', date: '2026-02-11', rideNo: 1 }),
      baseRide({ rideId: 'RIDE003', date: '2026-02-11', rideNo: 3 }),
    ];

    expect(sortRidesForDisplay(rides).map((ride) => ride.rideId)).toEqual([
      'RIDE001',
      'RIDE003',
      'RIDE002',
    ]);
  });
});
