# Tours and registration

_Last updated: 2026-12-24_

## Available in the current navigation

- From Home or the drawer, Tour presents the current (active) tour, when enrolled, upcoming tours and past tours, in that order, in a searchable selection. Selecting a tour lists its rides; selecting a ride opens ride details, including route, stages and expected times. Registered rides lazily load the rider's check-in history. When history exists, the rider can choose Ride info or Check-In; without history, Ride info remains the direct action and the status affordance explains that no records are available. The Home active-tour quick access and the Check-In view also provide self-check-in for today's ride only, using a freshly fetched live ride and rider history. When available, the selected tour's `tour-elevation` image appears above the ride list. Home uses the active tour's `ride-plan` image and name rather than a bundled image/year. See [inline tour images](tour-and-ride-documents.md#inline-tour-images).
- An active tour snapshot is loaded for the tour context; the app checks enrollment status before presenting active ride data. Past tour and ride data can be locally cached, but there is no supported offline mode.

## Tour statuses

The backend lifecycle is `PLANNING` → `PROVISIONING` → `OPEN` → `ACTIVE` → `COMPLETED` → `ARCHIVED`, and a tour can be `CANCELLED` at any point. Riders never receive `PLANNING`, `PROVISIONING` or `CANCELLED` tours from the tour list or tour details.

| Group | Statuses | Where it appears |
|---|---|---|
| Current | `ACTIVE` | Can be the tour context, see below |
| Upcoming | `OPEN` | Can be the tour context, see below; Join a Tour; **Upcoming Tours** on the Tour screen (every open tour) and **Upcoming tours** in Events (open tours the rider has a Rider ID for). Rides may already be published |
| Past | `COMPLETED`, `ARCHIVED` | **Past Tours** on the Tour screen and **Past tours** in Events |

- A tour cancelled and later archived is a past tour labelled **Cancelled**. The backend marks it by adding `CANCELLED TOUR` to its description.
- The Tour screen loads the tour list from the server each time it loads the catalog. Only past tours and their rides are cached, and the cache is used when the list cannot be loaded.
- A status the app does not know is shown as received.

## Tour context (active and open tours)

- The **context tours** are every `ACTIVE` tour and every `OPEN` tour (open for registration), whether or not the rider has registered, so that riders can register. The app always works with one of them, the **tour context**: Home, Training Challenge, Tour, Check-In, Events and self-check-in use it. "Active tour" elsewhere in these documents means the tour context.
- With one context tour, it is the tour context and nothing changes for the rider.
- With several context tours, immediately after sign-in the rider must choose a tour before using the app, unless a tour was remembered. The choice offers "Remember my selection".
- The remembered (default) tour is stored on the device only (not on the backend), one per rider. When it is set and still `ACTIVE` or `OPEN`, it becomes the tour context at sign-in without asking. When it is neither, it is cleared at the next load and the rider chooses again.
- Without a remembered tour, the rider chooses after every sign-in. Reopening the app without signing in again keeps the tour chosen in that session.
- When there are several context tours, the drawer offers **Switch Tour**, which uses the same tour list and remember option. Switching reloads the app on Home with the new tour context. The drawer shows the current tour's name, and "Open for registration" for an open tour.
- The tour list shows active tours first, then open tours soonest first. It marks open tours **Open**, the current tour, the default tour, tours the rider is registered for and, for open tours without a Rider ID yet, the rider's pre-registration status.
- Past Tours lists only tours that are no longer active. A notification about another active tour opens that tour's ride details without switching the tour context.

### When the tour context is open for registration

The tour has not started. The rider's pre-registration (pre-registration ID and status, from `GET /v1/tours/{tourId}/applicants/me`) takes the place of the Rider ID enrollment.

- **Home** shows a **Payment due** card for open payment requests and unpaid open payment activities (while Payments is in the menu; see [Payments](payments.md#paying-a-request)), and a **Pre-registration** card instead of the tour cards (Today's ride, Today's events, Training Challenge, Tour and self-check-in): the tour, its dates, and either the pre-registration ID, status and Rider ID (once allocated) with **View my registration**, or **View tour and pre-register** when the rider has not applied.
- **Tour** lists the tour's published rides. Check-in is not offered.
- **Events** lists the tour's registration events. Each opens that event's own details, whether or not the rider has pre-registered: the rider's registration when applied, else the tour details. These screens open within Events, so Back returns to the Events list, and are headed **Event - <event name>**.
- **Check-In** states that the tour has not started; self-check-in is not shown.

## Join a Tour (registration)

The drawer offers **Join a Tour**. It works for tours that are open for registration (`OPEN`), whether or not that tour is the tour context.

- **Open tours** lists the tours open for registration and the rider's own registrations with their status. A tour the rider has registered for appears only under registrations.
- Pre-registration, updates and withdrawal are offered only while the tour is `OPEN`. Afterwards the registration stays readable and unfinished activities show as Closed.
- When a tour the rider applied for is hidden from riders (for example cancelled), its row stays under registrations, marked **Unavailable**, shows the tour ID and cannot be opened. Reaching it another way, such as from a notification, shows that the tour is unavailable and to contact the organizers.
- A rider can view the details of every registration event of an open tour, whether or not they have pre-registered. Event details are its name, type, location, dates and activities. Recording an activity still needs a pre-registration.
- **Tour details** shows the tour summary and the details of one registration event: the one opened from Events, else the tour's pre-registration event. Activities are listed read-only, with their dates and notes. **Pre-register** is offered only on the tour's pre-registration event, when the rider has not applied and the backend reports its entry activity as eligible, open and self-service. Another event's details never pre-register the rider; they say that pre-registration comes first and link to the pre-registration event. A rider who has applied is offered **View my registration**.
- **Pre-register** states that this is an expression of interest, not a guaranteed place, collects the entry activity's inputs if any, and then shows the issued pre-registration ID. Experience and medical details are not asked here; they belong to the rider profile.
- **My registration** shows the status, the pre-registration ID, the Rider ID once allocated, the details of the event opened (else the pre-registration event), and its activities in order with their dates and state: Done, Open, Upcoming, Closed, Not eligible or Opted out. Open activities that riders cannot record are marked as handled by the organizers.
- For eligible, open, self-service activities the rider can choose a roommate by pre-registration ID, opt in to add-ons (only the options still offered), and **Withdraw** after a confirmation. The latest submitted values are shown and can be resubmitted while the activity is open. An update with no values is not accepted; the rider asks the organizers to remove a choice.
- The tour fee and each priced add-on are payment activities. **My registration** shows their amounts and payment status, and offers **Pay ₹X** (or **Opt out** for an optional add-on) as described in [Payments](payments.md). Opting out asks for confirmation, because this screen cannot undo it. Paying the tour fee moves the status to Tour fee paid. When payments are off for the tour, these activities show **Pay at the organizer's desk**.
- Withdrawal does not refund payments; the rider contacts the organizers.
- Withdrawal is final: a withdrawn rider cannot pre-register again for the same tour.

Statuses are Pre-registered, Confirmed, Wait-listed, Not accepted, Tour fee paid, Registered and Withdrawn. Organizers make every decision and allocate Rider IDs. The rider pays the tour fee in the app, or the organizers record an offline payment. Once the rider is Registered and the tour becomes active, the tour appears in the app like any other active tour.

## Implemented screens not currently linked into navigation

- `TourDashboardScreen` shows a tour banner, today's ride and a statistics placeholder, but is not linked into the current navigation. Today's **Not Riding**, stage check-in and **Quit Riding** actions are available from Home and the mounted Check-In view when the active-tour and backend policy rules allow them.

The Tour stack's parameterized Check-In Status screen is the mounted rider journey. The legacy dashboard screen remains unmounted and must not be described as an available journey. For registration states and API behavior see the backend [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md).
