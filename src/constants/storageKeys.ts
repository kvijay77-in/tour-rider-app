/**
 * SecureStore keys shared across auth flows.
 */

/** Remember-Me credentials saved by the Login screen. */
export const REMEMBERED_CREDENTIALS_KEY = 'auth.rememberedCredentials';

/** Set after a successful store-reviewer sign-in routed to the Review (Test) backend. */
export const REVIEW_ACTIVE_KEY = 'review.active';

/** Default tour context per rider profile on this device: JSON `{ [profileId]: tourId }`. */
export const DEFAULT_TOUR_CONTEXT_KEY = 'tourContext.defaults';

/** Tour context chosen for the current sign-in session: JSON `{ profileId, tourId }`. */
export const SESSION_TOUR_CONTEXT_KEY = 'tourContext.session';
