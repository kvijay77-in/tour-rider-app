# Tours and registration

_Last updated: 2026-12-09_

## Available in the current navigation

- From Home or the drawer, Tour presents the active tour, when enrolled, alongside historical tours in a searchable selection. Selecting a tour lists its rides; selecting a ride opens ride details, including route, stages and expected times. Registered rides lazily load the rider's check-in history. When history exists, the rider can choose Ride info or Check-In; without history, Ride info remains the direct action and the status affordance explains that no records are available. The Home active-tour quick access and the Check-In view also provide self-check-in for today's ride only, using a freshly fetched live ride and rider history. When available, the selected tour's `tour-elevation` image appears above the ride list. Home uses the active tour's `ride-plan` image and name rather than a bundled image/year. See [inline tour images](tour-and-ride-documents.md#inline-tour-images).
- An active tour snapshot is loaded for the tour context; the app checks enrollment status before presenting active ride data. Historical tour and ride data can be locally cached, but there is no supported offline mode.

## Multiple active tours (tour context)

- Several tours can be active at once. The app always works with one of them, the **tour context**: Home, Training Challenge, Tour, Check-In, Events and self-check-in use it. "Active tour" elsewhere in these documents means the tour context.
- With one active tour, it is the tour context and nothing changes for the rider.
- With several active tours, immediately after sign-in the rider must choose a tour before using the app, unless a default tour is set. The choice offers "Set as my default tour".
- A default tour is stored on the device only (not on the backend), one per rider. When it is set and still active, it becomes the tour context at sign-in without asking. When it is no longer active, it is cleared at the next load and the rider chooses again.
- Without a default, the rider chooses after every sign-in. Reopening the app without signing in again keeps the tour chosen in that session.
- When several tours are active, the drawer offers **Switch Tour**, which uses the same tour list and default option. Switching reloads the app on Home with the new tour context. The drawer shows the current tour's name.
- The tour list marks the current tour, the default tour and tours the rider is registered for. All active tours are listed, including ones the rider is not registered for.
- Past Tours lists only tours that are no longer active. A notification about another active tour opens that tour's ride details without switching the tour context.

## Implemented screens not currently linked into navigation

- `TourListScreen` lists available tours; `TourDetailsScreen` shows a tour; `TourRegistrationScreen` accepts experience level and optional medical conditions and special requirements, and submits an approval request. Submission does not itself guarantee a place on the tour.
- `TourDashboardScreen` shows a tour banner, today's ride and a statistics placeholder, but is not linked into the current navigation. Today's **Not Riding**, stage check-in and **Quit Riding** actions are available from Home and the mounted Check-In view when the active-tour and backend policy rules allow them.

The Tour stack's parameterized Check-In Status screen is the mounted rider journey. The legacy registration and dashboard screens remain unmounted and must not be described as available journeys. For registration states and API behavior see the backend [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md).
