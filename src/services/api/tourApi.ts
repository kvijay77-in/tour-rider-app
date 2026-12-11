/**
 * Tour API service.
 * Handles tour listing and details via tour-data-api.
 */

import { ApiError, apiClient } from './apiClient';
import { logger } from '../../utils/logger';
import type { ApiResponse, PaginatedResponse } from '../../types/api';
import type { RegistrationOpenTour } from '../../types/registration';
import { TourStatus, type Tour, type TourParticipation, type TourRider } from '../../types/tour';

const TAG = 'TourApi';

/**
 * List available tours.
 */
export async function getTours(
  params?: Record<string, string>,
): Promise<ApiResponse<PaginatedResponse<Tour>>> {
  logger.debug(TAG, 'Fetching tours list');
  return apiClient.get<PaginatedResponse<Tour>>('/v1/tours', { params });
}

/** `GET /v1/tours/active` payload: same structure as `GET /v1/tours`. */
interface ActiveToursPayload {
  tours?: Tour[];
  count?: number;
}

/**
 * Get every ACTIVE tour for the current organizer context.
 * Resolves to an empty list when none is active (`404 NO_ACTIVE_TOUR`).
 * Throws on any other failure.
 */
export async function getActiveTours(): Promise<Tour[]> {
  logger.debug(TAG, 'Fetching active tours');
  try {
    const response = await apiClient.get<ActiveToursPayload>('/v1/tours/active', {
      isExpectedError: (error) => error.statusCode === 404,
    });

    if (!response.success) {
      throw new ApiError(
        response.error?.message ?? 'Active tours could not be loaded.',
        0,
        response.error?.code,
      );
    }

    return Array.isArray(response.data?.tours) ? response.data.tours : [];
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      return [];
    }
    throw error;
  }
}

/**
 * Get every OPEN tour (`GET /v1/tours?status=OPEN`), whether or not the rider
 * has applied. Throws on failure.
 */
export async function getOpenTours(): Promise<Tour[]> {
  logger.debug(TAG, 'Fetching open tours');
  const response = await getTours({ status: TourStatus.OPEN });
  if (!response.success) {
    throw new ApiError(
      response.error?.message ?? 'Open tours could not be loaded.',
      0,
      response.error?.code,
    );
  }

  // The tours endpoint may return an array, `{ items }` or `{ tours }`.
  const payload: unknown = response.data;
  const record = (payload ?? {}) as { items?: unknown; tours?: unknown };
  const tours = Array.isArray(payload)
    ? payload
    : Array.isArray(record.items) ? record.items : Array.isArray(record.tours) ? record.tours : [];
  // Never trust the filter alone: only OPEN tours may become the tour context.
  return (tours as Tour[]).filter((tour) => tour.status === TourStatus.OPEN);
}

/**
 * Get the tours currently open for registration. Throws on failure.
 */
export async function getRegistrationOpenTours(): Promise<RegistrationOpenTour[]> {
  logger.debug(TAG, 'Fetching tours open for registration');
  const response = await apiClient.get<{ tours?: RegistrationOpenTour[]; count?: number }>(
    '/v1/tours/registration-open',
  );

  if (!response.success) {
    throw new ApiError(
      response.error?.message ?? 'Tours open for registration could not be loaded.',
      0,
      response.error?.code,
    );
  }

  return Array.isArray(response.data?.tours) ? response.data.tours : [];
}

/**
 * Get tour details by tour ID.
 */
export async function getTourDetails(
  tourId: string,
): Promise<ApiResponse<Tour>> {
  logger.debug(TAG, `Fetching tour details for ${tourId}`);
  return apiClient.get<Tour>(`/v1/tours/${encodeURIComponent(tourId)}`);
}

/**
 * Get rider's enrollment details for a specific tour by riderId.
 */
export async function getTourRider(
  tourId: string,
  riderId: string,
): Promise<ApiResponse<TourRider>> {
  logger.debug(TAG, `Fetching tour rider ${riderId} for tour ${tourId}`);
  return apiClient.get<TourRider>(
    `/v1/tours/${encodeURIComponent(tourId)}/riders/${encodeURIComponent(riderId)}`,
  );
}

/**
 * Get rider's enrollment details for a specific tour by profileId.
 * Uses a query parameter to look up enrollment by the rider's profile ID
 * instead of the tour-specific riderId (which the app may not know yet).
 */
export async function getTourRiderByProfile(
  tourId: string,
  profileId: string,
): Promise<ApiResponse<TourRider>> {
  logger.debug(TAG, `Fetching tour enrollment for profile ${profileId} in tour ${tourId}`);
  return apiClient.get<TourRider>(
    `/v1/tours/${encodeURIComponent(tourId)}/riders`,
    {
      params: { profileId },
      isExpectedError: (error) => error.statusCode === 404,
    },
  );
}

/** Get all tour participation records for the signed-in rider profile. */
export async function getProfileTourParticipations(
  profileId: string,
): Promise<ApiResponse<PaginatedResponse<TourParticipation>>> {
  logger.debug(TAG, `Fetching tour participations for profile ${profileId}`);
  const response = await apiClient.get<unknown>(
    `/v1/profile/${encodeURIComponent(profileId)}/tours`,
  );

  if (!response.success) {
    return response as ApiResponse<PaginatedResponse<TourParticipation>>;
  }

  const payload = response.data;
  logger.debug(
    TAG,
    `Profile tours raw payload: ${Array.isArray(payload) ? `array(${payload.length})` : JSON.stringify(payload && typeof payload === 'object' ? Object.keys(payload) : typeof payload)}`,
  );
  let items: unknown[] = [];
  if (Array.isArray(payload)) {
    items = payload;
  } else if (payload && typeof payload === 'object') {
    // Accept `items`, `tours`, `participations`, ... : the first array-valued key wins.
    const record = payload as Record<string, unknown>;
    const key = ['items', 'tours', 'participations', 'riders'].find((k) => Array.isArray(record[k]))
      ?? Object.keys(record).find((k) => Array.isArray(record[k]));
    if (key) items = record[key] as unknown[];
  }

  return {
    ...response,
    data: { items: items as TourParticipation[] },
  };
}
