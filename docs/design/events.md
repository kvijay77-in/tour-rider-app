# Events design

_Last updated: 2026-12-11_

The Rider App uses the event endpoints in the tour-data-api Rider API. `eventApi` owns typed calls and URL encoding; `EventsScreen` groups a rider's tour participations with the active tour first, then links to upcoming and past tours (`RiderTourList`); `EventDetailsScreen` loads the selected event, occurrences, bootstrap, and rider progress. The Events stack is mounted as a drawer destination next to Tour.

## Data ownership

- `GET /v1/tours/{tourId}/events` supplies list-card event definitions.
- `GET /v1/tours/{tourId}/events/bootstrap` is the caller-aware source for registration and resolved per-activity `selfServiceAllowed` values on `PLANNED` and `ACTIVE` occurrences that have not ended, with each activity's window (`opensOn`, `closesOn`, `windowOpen`).
- `GET /v1/tours/{tourId}/riders/{riderId}/events/progress` supplies the caller's non-cancelled activity status/method/record ID and registration state. Its registration list covers listed occurrences outside bootstrap's future-occurrence window.
- `GET /v1/tours/{tourId}/events/{eventId}/occurrences` supplies date, sequence, and lifecycle status.
- Registration and self-record mutations use only Rider API endpoints. Refresh bootstrap and progress after both successful and failed mutations.

## Permission and action rules

The client checks occurrence lifecycle and registration state to present the requested controls, but uses only bootstrap's resolved activity boolean for self-service eligibility. It does not resolve event → occurrence → activity overrides or user assignments. The backend remains authoritative for lifecycle, registration, ordering, prerequisites, option validation, ownership, and permission checks.

Registered riders may register or unregister only for `PLANNED` occurrences when event registration is enabled. For `ACTIVE` occurrences, participation is available to registered riders or to all riders when registration is disabled. Self-service activity controls require the bootstrap permission; variant choices are required for completion when supplied; opt-out additionally requires `allowOptOut`. Existing own progress records may be cancelled only while bootstrap still permits self-service. After refresh, absent records are eligible for redo.

The event journey contains no QR scanner, baggage custody action, release workflow, or reconciliation UI. Those operational functions remain staff-side.

`windowOpen: false` hides Mark complete and Opt out; cancelling an existing record is not window-bound. `loadTourEvents` drops `participantScope = APPLICANT` events, so the Events and Home lists show tour events only.

## Registration (applicant) events

The Join a Tour screens use the same event endpoints, keyed by the pre-registration ID for progress. For `APPLICANT` events the bootstrap also returns the caller's `participant`, and per activity `eligible` and `enabledInputOptions`.

- `src/utils/registrationPresentation.ts` selects the registration event and occurrence and builds the timeline. An action is offered only when the occurrence is `ACTIVE` and the activity is `selfServiceAllowed`, `eligible` and `windowOpen`; none of these is recomputed. The device's UTC date only tells Upcoming from Closed.
- `ActivityInputForm` renders any activity's `inputFields` (`TEXT`, `SELECT`, `MULTI_SELECT`, `BOOLEAN`, `PARTICIPANT_REF`). `src/utils/activityInputs.ts` holds prefill, validation and the self-record body. `variantOptions` are shown as a required choice and sent as `variantSelected`.
- A `CAPTURE_INPUT` update needs at least one value, because the backend keeps the previous submission when a record carries none.
- Pre-registration records the `CREATE_PARTICIPANT` activity; withdrawal records `WITHDRAW_PARTICIPANT` after confirmation. `SET_STATUS` and `ALLOCATE_RIDER_ID` are staff-only. Records of these four effects cannot be cancelled.
