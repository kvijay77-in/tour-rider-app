# Requirement: per-event sign-up for Applicant events

_Written: 2026-12-24. Status: draft requirement, not yet planned or built._

## Problem

A tour can have several `APPLICANT` events. One of them is the pre-registration event, which issues the pre-registration ID. A rider who opens one of the other events cannot sign up to that event:

- No sign-up exists for `APPLICANT` events, so nothing is written to `EventRegistration-{tourId}`.
- Every applicant of the tour is treated as taking part in every `APPLICANT` event.

**Wanted:** a rider signs up to the event they selected, and that sign-up is recorded against that event in `EventRegistration-{tourId}`.

## Terms

| Term | Meaning |
|---|---|
| Pre-registration | Applying for the tour. Once per tour. Issues the pre-registration ID. Done through the event with the `CREATE_PARTICIPANT` activity |
| Sign-up | A rider choosing to take part in one particular event. New for `APPLICANT` events |

"Registration" already means both things in code and screens. The app should say **Sign up** for the new action.

## Requirements

Only the problem above and the **Wanted** line come from the product owner. The points below are a proposal to confirm, together with the [open questions](#open-questions).

1. An organizer can choose, per `APPLICANT` event, whether it needs sign-up. It is off by default, so existing events behave as now.
2. The pre-registration event never needs sign-up.
3. A pre-registered rider can sign up to an event that needs it. The record holds the event, the occurrence and the pre-registration ID.
4. Signing up issues no new ID and does not change the applicant's status.
5. A rider can cancel a sign-up while sign-up is open.
6. For an event that needs sign-up, activities can be recorded or paid only after signing up. This applies to riders and staff.
7. A rider who has not pre-registered can view the event's details, and is told to pre-register first.
8. The app shows each event's state: signed up, not signed up, or sign-up closed.
9. Organizers can see who signed up, by name, and can add or remove a sign-up.
10. A withdrawn applicant's sign-ups no longer count.
11. Dashboards and reminders for such an event count only signed-up applicants.

## Open questions

1. **Is pre-registration required before sign-up?** Proposed: yes, because the sign-up is stored under the pre-registration ID.
2. **When is sign-up open?** Today sign-up is allowed only while an occurrence is `PLANNED`, but activities need an `ACTIVE` occurrence, and applicant occurrences often run for weeks. Should `APPLICANT` events also allow sign-up while `ACTIVE`, or have their own opening and closing dates?
3. **Per occurrence or per event?** The table is keyed by occurrence. Proposed: per occurrence.
4. **Which statuses may sign up?** For example, only `CONFIRMED` or later, or any status except `WITHDRAWN`.
5. **After a Rider ID is allocated,** can the applicant still sign up or cancel?
6. **Cancelling after payment:** block it, or allow it and leave the refund to organizers?
7. **Are capacity limits needed?** Not requested.
8. **Should signing up or cancelling send a notification?**

## How it works today

Checked against the `feature-first-release` branch of each repository.

### Backend (`tour-data-api`)

| Area | Current behaviour | Where |
|---|---|---|
| Event definition | `registrationEnabled: true` is rejected on `APPLICANT` events | `src/layers/common/event_effects.py` |
| Rider sign-up and cancel | Require an active tour rider, so an applicant cannot use them | `register_self`, `unregister_self` in `event_self_service.py` |
| Sign-up window | Needs `registrationEnabled` and a `PLANNED` occurrence | `_check_registration_open`, same file |
| Staff sign-up | Accepts only tour riders. Names are looked up in `TourRider`, so applicant names would be blank | `staff_register`, `_rider_names`, same file |
| Recording activities and payments | The `APPLICANT` path never checks sign-up | `record_activity`, `check_self_record_eligibility`, `self_record_candidates` in `event_engine.py` |
| Rider bootstrap | `registered` is not returned for `APPLICANT` occurrences | `get_bootstrap`, same file |
| Rider progress | Sign-up state is worked out from `TourRider`, so applicants show as not registered | `_rider_registration_statuses`, same file |
| Dashboard | Every non-withdrawn applicant counts as registered | `event_engine.py` |
| Storage | `EventRegistration-{tourId}`: key `occurrenceId` + `riderId`, index `RiderIdIndex` | `event_registration.py` |

Pre-registration ID and Rider ID prefixes must differ within a tour, so both can share the `riderId` key. `APPLICANT` records keep using the pre-registration ID after a Rider ID is allocated.

The backend requirements currently say `APPLICANT` events have no event registration (`docs/requirements/events.md`, `docs/requirements/tour-registration.md`). Both need changing, with the matching design and API docs.

### Management app (`tour-mgmt-app`)

- `EventDefinitionEditorScreen` hides **Registration required** for `APPLICANT` events and always sends `false`.
- `OccurrenceRegistrationsScreen` manages sign-ups for tour-rider events.

### Rider app (`tour-rider-app`)

- `registerForOccurrence` and `unregisterFromOccurrence` already exist in `src/services/api/eventApi.ts`, and `EventDetailsScreen` uses sign-up for tour-rider events.
- Applicant events use `TourDetailsScreen` (not pre-registered) and `MyRegistrationScreen` (pre-registered). Neither has a sign-up action.
- `buildRegistrationTimeline` in `src/utils/registrationPresentation.ts` offers activity actions without checking sign-up.
- The event list already labels each event "Registration required" or "Registration not required".

Changes made on 2026-12-24 that this builds on (uncommitted when this was written):

- Any applicant event's details can be viewed, with or without pre-registration.
- **Pre-register** appears only on the pre-registration event.
- Events opened from the Events list stay in the Events stack, so Back returns to the list.

## Test data in dev (tour `TOT-2027`, as of 2026-12-24)

| Event | Role | Occurrence |
|---|---|---|
| Join the tour (`EVT-JOINTOUR`) | Pre-registration event | Active |
| Testing Payments | Other applicant event | Active |
| Collect Payment | Other applicant event, dated 2026-12-24 only | None |
| 1 Event 1 Activity | Other applicant event | None |

An event with no occurrence cannot be signed up to, and its activities show as Closed.
