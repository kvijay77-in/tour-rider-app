# Tours and registration

_Last updated: 2026-12-10_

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

## Join a Tour (registration)

The drawer offers **Join a Tour**. It works for tours that are open for registration, which are still being planned and so are never the tour context.

- **Open tours** lists the tours open for registration and the rider's own registrations with their status. A tour the rider has registered for appears only under registrations.
- **Tour details** shows the tour summary and the registration event with its dates. **Pre-register** is offered only when the rider has not applied and the backend reports the entry activity as eligible, open and self-service. A rider who has applied is offered **View my registration**.
- **Pre-register** states that this is an expression of interest, not a guaranteed place, collects the entry activity's inputs if any, and then shows the issued pre-registration ID. Experience and medical details are not asked here; they belong to the rider profile.
- **My registration** shows the status, the pre-registration ID, the Rider ID once allocated, and the registration activities in order with their dates and state: Done, Open, Upcoming, Closed or Not eligible. Open activities that riders cannot record are marked as handled by the organizers.
- For eligible, open, self-service activities the rider can choose a roommate by pre-registration ID, opt in to add-ons (only the options still offered), and **Withdraw** after a confirmation. The latest submitted values are shown and can be resubmitted while the activity is open. An update with no values is not accepted; the rider asks the organizers to remove a choice.
- Withdrawal is final: a withdrawn rider cannot pre-register again for the same tour.

Statuses are Pre-registered, Confirmed, Wait-listed, Not accepted, Tour fee paid, Registered and Withdrawn. Organizers make every decision, record the fee payment and allocate Rider IDs. Once the rider is Registered and the tour becomes active, the tour appears in the app like any other active tour.

## Implemented screens not currently linked into navigation

- `TourDashboardScreen` shows a tour banner, today's ride and a statistics placeholder, but is not linked into the current navigation. Today's **Not Riding**, stage check-in and **Quit Riding** actions are available from Home and the mounted Check-In view when the active-tour and backend policy rules allow them.

The Tour stack's parameterized Check-In Status screen is the mounted rider journey. The legacy dashboard screen remains unmounted and must not be described as an available journey. For registration states and API behavior see the backend [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md).
