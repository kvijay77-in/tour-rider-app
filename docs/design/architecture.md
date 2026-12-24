# Rider app architecture

_Last updated: 2026-12-14_

The Expo/React Native app targets iOS and Android; it has no supported Rider web client. Amplify Auth handles sign-in to the rider Cognito User Pool owned and managed by [tour-data-api](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/guides/deployment.md). The app calls the tour-data-api API Gateway HTTP API (**RiderApi**) through `src/services/api/apiClient.ts`, with a rider-pool JWT authorizer. Payment calls go through the same client to a second base URL, the **Payments Rider API**, with the same token (see [payments](payments.md#base-url-and-configuration)). The backend owns AWS infrastructure, contracts and permissions; see its [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md) and [RBAC source](https://github.com/kvijay77-in/tour-data-api/blob/main/src/layers/common/rbac.py). Rider check-in presentation interprets backend-resolved ride `selfService` and record metadata; it does not duplicate authorization or persist action eligibility locally.

```mermaid
flowchart LR
    Rider --> Expo["Expo rider app (iOS, Android)"]
    Expo --> Auth["Amplify Auth"]
    Auth --> Pool["Rider Cognito User Pool (backend-owned)"]
    Expo --> Client["apiClient: authenticated fetch"]
    Client --> Gateway["tour-data-api API Gateway HTTP API (RiderApi)"]
    Pool -- "JWT verified by rider-pool authorizer" --> Gateway
    Gateway --> Backend["Backend services and storage (backend-owned)"]
    Client --> Payments["Payments Rider API (own base URL)"]
    Pool -- "JWT verified by rider-pool authorizer" --> Payments
    Payments --> Backend
```

`RootNavigator` selects `AuthNavigator` or `AppNavigator`. `AppNavigator` provides `RiderContext`, `TourContext`, `PaymentsContext`, and `NotificationContext` around a profile gate, a tour context gate and `MainDrawerNavigator`. The active drawer shows the current tour's name above its items and contains Home, View Profile, Notifications, Training Challenge, Tour, Switch Tour (only while more than one tour is active or open), Events, Join a Tour, Payments (see [when it is shown](payments.md#screens-and-navigation)), and Change Password; `TourStackNavigator` contains TourRides, RideDetails, and the parameterized CheckInStatus screen, while `EventsStackNavigator` contains the event list and event details. Home and CheckInStatus reuse `SelfCheckInPanel` for today's ride. `MainNavigator` is a legacy bottom-tab implementation **not used** by the active root. `RegistrationStackNavigator` contains the registration screens (see [Tour registration](#tour-registration)). The `PaymentStatus`, `PaymentReceipt` and `MockUpiApp` screens are modals above the drawer. The tour dashboard screen remains unmounted.

```mermaid
flowchart TD
    Root -->|signed out| AuthNav["Login / Sign Up / Forgot Password / forced change"]
    Root -->|signed in| ProfileGate
    ProfileGate -->|incomplete| Create["Profile creation"]
    ProfileGate -->|complete| TourGate["Tour context gate"]
    TourGate -->|several active tours, none chosen| Pick["TourSelection (forced)"]
    TourGate -->|tour context resolved or no active tour| Drawer["MainDrawerNavigator"]
    Pick --> Drawer
    Drawer --> Home["Home + today's self-check-in quick access"]
    Drawer --> Profile
    Drawer --> Notifications
    Drawer --> Training["Training Challenge placeholder"]
    Drawer --> Password["Change Password"]
    Drawer --> Tour["TourStackNavigator: rides → ride details → parameterized check-in status"]
    Drawer --> Events["EventsStackNavigator: tour-grouped list → event details"]
    Drawer --> Switch["Switch Tour (several active tours only)"]
    Drawer --> Join["RegistrationStackNavigator: open tours → tour details → pre-register → my registration"]
    Drawer --> Pay["Payments: due and history"]
    Drawer -. "above the drawer" .-> Modals["Modal screens: PaymentStatus, PaymentReceipt, MockUpiApp"]
```

Context providers own session, rider profile, tour context, payment and inbox state; hooks in `src/hooks/` expose them to screens. Services in `src/services/api/` use the shared API client for authenticated requests and errors. SQLite stores limited profile definitions, the active tour snapshot and past tours with their rides; this is caching, **not an offline feature**. Screens refresh from the server as appropriate. Payment data is never cached. See [profile schema](profile-schema.md), [notifications](notifications.md) and [payments](payments.md).

## Tour context

The **context tours** (`contextTours`) are every ACTIVE tour from `GET /v1/tours/active` (`{ tours, count }`, `404 NO_ACTIVE_TOUR` when none) followed by every OPEN tour from `GET /v1/tours?status=OPEN`, soonest first (`mergeContextTours`). If either request fails the load fails and there is no tour context. `TourContext` makes exactly one of them the **tour context**, exposed as `activeTour`; Home, Training Challenge, Tour, Check-In, Events and the self-check-in panel all work with it. On each load (sign-in, app start with a restored session, pull-to-refresh) `resolveTourContext` picks:

1. no context tour: no tour context;
2. one context tour: that tour;
3. several context tours: the tour chosen in this sign-in session, else the rider's default tour, else none, and `needsTourSelection` makes `AppNavigator` show the forced `TourSelection` screen instead of the drawer.

A default tour that is neither ACTIVE nor OPEN any more is forgotten on load. `tourContextPreferenceStore` keeps both choices in SecureStore on the device only, never on the backend:

| Key | Value | Cleared |
|---|---|---|
| `tourContext.defaults` | `{ [profileId]: tourId }`: one default per rider on the device | when that tour is neither active nor open, when unticked in the picker, on account deletion; **kept on sign-out** |
| `tourContext.session` | `{ profileId, tourId }`: the current tour context | on every sign-in and sign-out, and on account deletion |

So a rider without a default chooses after every sign-in, while an app restart keeps the session's tour. The resolved tour is always written back as the session choice, so a change in the number of context tours never switches tours mid-session. `TourContextPicker` (tour list with Open/Current/Default/Registered labels, the pre-registration status of open tours without a Rider ID, and a "Remember my selection" option that sets the default tour) is shared by `TourSelection` and the drawer's `SwitchTour` screen. The Registered label and pre-registration statuses (`registeredTourIds`, `applicantStatuses`) come from the profile tour participations, fetched only when there are several context tours.

For an OPEN tour context `TourContext` also loads `application` from `GET /v1/tours/{tourId}/applicants/me` (null when not applied); `refreshApplication` reloads it, and Home calls it on focus. Enrollment and rides load as for an active tour; rides may already be published. Home replaces its tour cards with `PreRegistrationCard` (the [Payment due card](payments.md#screens-and-navigation) shows for either kind of tour); the Tour screen shows the context tour's rides without check-in; Events lists the tour's registration (`APPLICANT`) events from the bootstrap and opens them in the registration screens, which the Events stack also holds so that Back returns to the list; the check-in screens state that the tour has not started, and `SelfCheckInPanel` already requires an ACTIVE tour. After a switch the drawer is reset to Home so the Tour and Events stacks hold no screens of the previous tour. Until the first resolution after sign-in, `AppNavigator` covers the app with a loading overlay. The SQLite active tour snapshot caches the tour context only.

Past Tours leaves out every active tour, not only the tour context. Notifications for another active tour still open that tour's ride details by explicit `tourId`; they do not switch the tour context.

## Tour registration

The **Join a Tour** stack passes a `tourId` between its screens and does not use `TourContext`, so it works for any open tour whether or not it is the tour context. The open list comes from `GET /v1/tours/registration-open`, the rider's registrations from the profile tour participations (rows with a `preRegistrationId`), and each screen's data from the tour, event bootstrap and `GET /v1/tours/{tourId}/applicants/me` (404 means not applied). A 404 for the tour itself means the tour is hidden from riders. The bootstrap's activity permissions ignore the tour status, so the app offers registration actions only when the tour is `OPEN`.

The handover is automatic. When the organizers allocate a Rider ID the backend creates the `TourRider` row, and once the tour is `ACTIVE` the existing tour context and enrollment lookup treat the rider like any other. Participation rows without a `riderId` are ignored by the tour, check-in and events screens.

## Tour, check-in and events screens

`utils/tourStatus.ts` holds the status labels and the grouping into upcoming (`OPEN`) and past (`COMPLETED`, `ARCHIVED`) tours. The Tour screen reads the tour list from `GET /v1/tours` and syncs the past tours into the SQLite cache with `syncHistoricalTourCatalog`, which removes tours no longer listed and drops rides saved before a tour was over. The cache is read only when the request fails.

The Tour screen resolves rider participation from the profile tour endpoint and lazily caches check-in history only for the current session, keyed by tour and ride number. Pull-to-refresh clears that history cache. The Rider API's 404/empty history result is rendered as unavailable data, while unexpected API failures remain errors. `SelfCheckInPanel` does not use that ride cache for eligibility: on focus it fetches `/rides/today` and the caller's ride-number history, requires an active enrolled tour, and interprets only the returned `selfService` policy and live ride/stage state. Each mutation refreshes both the panel and, when mounted in CheckInStatus, its timeline. Quit Riding cannot be cancelled by the rider; the confirmation calls out organizer safety follow-up.

The Events stack lists events for the rider's tours, with the tour context first. Event details load definitions, occurrences, caller-aware bootstrap, and rider progress. Bootstrap supplies registration and resolved activity self-service permissions for future planned/active occurrences; progress supplies record IDs, status/method, and registration state for occurrences outside that window. The client does not resolve permission inheritance or sequence/prerequisite policy. Event registration is limited to planned occurrences; participation controls require an active occurrence and the returned backend permission. Baggage custody and reconciliation remain staff-only.

`DocumentsSection` is reused by the selected Tour view and Ride Details. It requests the scope-specific artifact manifest, hides itself after an empty/404 result, and shows load/transfer errors. It strips presigned URLs from display state and obtains a fresh one-item manifest only when opening a document. SDK 57 FileSystem downloads to app-private document storage with progress; Expo Sharing opens the local file through the platform sheet without requesting external-storage permission. A failed download refreshes the manifest and retries once.

Home and Training Challenge use `useTourArtifactImages` for the tour context's `ride-plan` and `training-challenge` images; Tour displays the selected tour's `tour-elevation` above its rides. Inline images keep presigned URLs only in focused-screen memory, refresh on focus or tour changes, and retry a failed image once with a fresh filtered manifest. URLs are cleared on blur and are never persisted. See [artifacts](artifacts.md).
