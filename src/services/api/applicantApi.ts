/** The signed-in rider's tour application. */

import { ApiError, apiClient } from './apiClient';
import { logger } from '../../utils/logger';
import type { MyApplication } from '../../types/registration';

const TAG = 'ApplicantApi';

/**
 * Get the caller's application for a tour.
 * Resolves to `null` when the rider has not applied (404). Throws on any other failure.
 */
export async function getMyApplication(tourId: string): Promise<MyApplication | null> {
  logger.debug(TAG, `Fetching application for tour ${tourId}`);
  try {
    const response = await apiClient.get<MyApplication>(
      `/v1/tours/${encodeURIComponent(tourId)}/applicants/me`,
      { isExpectedError: (error) => error.statusCode === 404 },
    );

    if (!response.success) {
      throw new ApiError(
        response.error?.message ?? 'Your application could not be loaded.',
        0,
        response.error?.code,
      );
    }

    return response.data ?? null;
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      return null;
    }
    throw error;
  }
}
