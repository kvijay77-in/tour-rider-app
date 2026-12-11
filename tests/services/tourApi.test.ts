/**
 * Unit tests for src/services/api/tourApi.ts
 */

import {
  getActiveTours,
  getOpenTours,
  getRegistrationOpenTours,
  getProfileTourParticipations,
  getTours,
  getTourDetails,
  getTourRider,
  getTourRiderByProfile,
} from '../../src/services/api/tourApi';
import { ApiError, apiClient } from '../../src/services/api/apiClient';

jest.mock('../../src/services/api/apiClient', () => {
  class MockApiError extends Error {
    constructor(message: string, public statusCode: number, public code?: string) {
      super(message);
    }
  }
  return {
    ApiError: MockApiError,
    apiClient: {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
    },
  };
});

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockedGet = apiClient.get as jest.MockedFunction<typeof apiClient.get>;

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// getTours
// ---------------------------------------------------------------------------

describe('getTours', () => {
  it('calls GET /v1/tours', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { items: [{ tourId: 'T1', name: 'Tour 1' }] },
      timestamp: '2026-01-01T00:00:00Z',
    });

    const result = await getTours();
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours', { params: undefined });
    expect(result.success).toBe(true);
  });

  it('forwards query params', async () => {
    mockedGet.mockResolvedValueOnce({ success: true, data: { items: [] }, timestamp: '' });
    await getTours({ status: 'ACTIVE' });
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours', { params: { status: 'ACTIVE' } });
  });
});

// ---------------------------------------------------------------------------
// getActiveTours
// ---------------------------------------------------------------------------

describe('getActiveTours', () => {
  it('returns every active tour from GET /v1/tours/active', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { tours: [{ tourId: 'T1' }, { tourId: 'T2' }], count: 2 },
      timestamp: '',
    });

    const tours = await getActiveTours();
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours/active', expect.objectContaining({
      isExpectedError: expect.any(Function),
    }));
    expect(tours.map((tour) => tour.tourId)).toEqual(['T1', 'T2']);
  });

  it('returns an empty list for 404 NO_ACTIVE_TOUR', async () => {
    mockedGet.mockRejectedValueOnce(new ApiError('No active tour', 404, 'NO_ACTIVE_TOUR'));
    await expect(getActiveTours()).resolves.toEqual([]);
  });

  it('rethrows other errors', async () => {
    mockedGet.mockRejectedValueOnce(new ApiError('Server error', 500));
    await expect(getActiveTours()).rejects.toThrow('Server error');
  });

  it('throws when the response is not successful', async () => {
    mockedGet.mockResolvedValueOnce({
      success: false,
      error: { code: 'BAD', message: 'Bad response' },
      timestamp: '',
    });
    await expect(getActiveTours()).rejects.toThrow('Bad response');
  });
});

// ---------------------------------------------------------------------------
// getOpenTours
// ---------------------------------------------------------------------------

describe('getOpenTours', () => {
  it('lists OPEN tours from GET /v1/tours?status=OPEN', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { items: [{ tourId: 'T1', status: 'OPEN' }, { tourId: 'T2', status: 'OPEN' }] },
      timestamp: '',
    });

    const tours = await getOpenTours();
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours', { params: { status: 'OPEN' } });
    expect(tours.map((tour) => tour.tourId)).toEqual(['T1', 'T2']);
  });

  it('accepts a { tours } payload and keeps only OPEN tours', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { tours: [{ tourId: 'T1', status: 'OPEN' }, { tourId: 'T2', status: 'ACTIVE' }] },
      timestamp: '',
    });
    await expect(getOpenTours()).resolves.toEqual([{ tourId: 'T1', status: 'OPEN' }]);
  });

  it('throws when the response is not successful', async () => {
    mockedGet.mockResolvedValueOnce({
      success: false,
      error: { code: 'BAD', message: 'Bad response' },
      timestamp: '',
    });
    await expect(getOpenTours()).rejects.toThrow('Bad response');
  });
});

// ---------------------------------------------------------------------------
// getTourDetails
// ---------------------------------------------------------------------------

describe('getTourDetails', () => {
  it('calls GET /v1/tours/{tourId}', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { tourId: 'T1', name: 'Test Tour' },
      timestamp: '',
    });

    const result = await getTourDetails('T1');
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours/T1');
    expect(result.data).toEqual({ tourId: 'T1', name: 'Test Tour' });
  });

  it('encodes tourId with special characters', async () => {
    mockedGet.mockResolvedValueOnce({ success: true, timestamp: '' });
    await getTourDetails('TOUR/2026');
    expect(mockedGet).toHaveBeenCalledWith(`/v1/tours/${encodeURIComponent('TOUR/2026')}`);
  });
});

// ---------------------------------------------------------------------------
// getTourRider
// ---------------------------------------------------------------------------

describe('getTourRider', () => {
  it('calls GET /v1/tours/{tourId}/riders/{riderId}', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { riderId: 'R1', profileId: 'P1', status: 'ACTIVE' },
      timestamp: '',
    });

    await getTourRider('T1', 'R1');
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours/T1/riders/R1');
  });
});

// ---------------------------------------------------------------------------
// getTourRiderByProfile
// ---------------------------------------------------------------------------

describe('getTourRiderByProfile', () => {
  it('calls GET /v1/tours/{tourId}/riders with profileId param', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { riderId: 'R1', profileId: 'P1' },
      timestamp: '',
    });

    await getTourRiderByProfile('T1', 'P1');
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours/T1/riders', {
      params: { profileId: 'P1' },
      isExpectedError: expect.any(Function),
    });
  });

  it('classifies 404 as expected for enrollment lookup', async () => {
    mockedGet.mockResolvedValueOnce({ success: false, error: { code: 'NOT_FOUND', message: 'not found' }, timestamp: '' });
    await getTourRiderByProfile('T1', 'P1');
    const options = mockedGet.mock.calls[0][1] as { isExpectedError?: (error: { statusCode: number }) => boolean };
    expect(options.isExpectedError?.({ statusCode: 404 })).toBe(true);
    expect(options.isExpectedError?.({ statusCode: 400 })).toBe(false);
  });
});

describe('getProfileTourParticipations', () => {
  it('normalizes the profile participation list', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { items: [{ tourId: 'T1', riderId: 'R1', profileId: 'P1', status: 'REGISTERED' }] },
      timestamp: '',
    });

    const result = await getProfileTourParticipations('P/1');
    expect(mockedGet).toHaveBeenCalledWith('/v1/profile/P%2F1/tours');
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.items[0]?.tourId).toBe('T1');
  });
});

describe('getRegistrationOpenTours', () => {
  it('reads the tours open for registration', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { tours: [{ tourId: 'T9', registrationEventId: 'EVT-REG' }], count: 1 },
      timestamp: '',
    });

    await expect(getRegistrationOpenTours()).resolves.toEqual([
      { tourId: 'T9', registrationEventId: 'EVT-REG' },
    ]);
    expect(mockedGet).toHaveBeenCalledWith('/v1/tours/registration-open');
  });

  it('resolves to an empty list and throws on an unsuccessful response', async () => {
    mockedGet.mockResolvedValueOnce({ success: true, data: { count: 0 }, timestamp: '' });
    await expect(getRegistrationOpenTours()).resolves.toEqual([]);

    mockedGet.mockResolvedValueOnce({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Boom' },
      timestamp: '',
    });
    await expect(getRegistrationOpenTours()).rejects.toThrow('Boom');
  });
});
