/**
 * Messages for failures that are not about a business rule: the request did not
 * get through, or the server could not handle it. Screens check their own error
 * codes first. Only a request that got no response blames the connection.
 */

// Type only: pure utilities import this file, and apiClient loads the app config.
import type { ApiError } from '../services/api/apiClient';

export const NETWORK_MESSAGE = 'The server could not be reached. Check your connection and try again.';
export const SERVER_ERROR_MESSAGE =
  'Something went wrong on our side. Try again later, and contact the organizers if it continues.';
export const SERVICE_UNAVAILABLE_MESSAGE = 'The service is temporarily unavailable. Try again in a few minutes.';
export const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests. Wait a moment and try again.';
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Sign in again.';
export const FORBIDDEN_MESSAGE = 'You do not have permission to do this. Contact the organizers.';
export const NOT_SET_UP_MESSAGE = 'This feature is not set up in the app. Contact the organizers.';

/** The message for an error code and HTTP status; `null` when neither is such a failure. */
export function getFailureMessage(code?: string, status?: number): string | null {
  if (code === 'NETWORK_ERROR') return NETWORK_MESSAGE;
  if (code === 'CONFIG_ERROR') return NOT_SET_UP_MESSAGE;
  if (status === 401 || code === 'UNAUTHORIZED') return SESSION_EXPIRED_MESSAGE;
  if (status === 403 || code === 'FORBIDDEN') return FORBIDDEN_MESSAGE;
  if (status === 429) return TOO_MANY_REQUESTS_MESSAGE;
  if (status === 502 || status === 503 || status === 504) return SERVICE_UNAVAILABLE_MESSAGE;
  if (code === 'INTERNAL_ERROR' || (status !== undefined && status >= 500)) return SERVER_ERROR_MESSAGE;
  return null;
}

/** As `getFailureMessage`, for anything a request threw. */
export function getServerErrorMessage(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'ApiError') return null;
  const { errorCode, statusCode } = error as ApiError;
  return getFailureMessage(errorCode, statusCode);
}
