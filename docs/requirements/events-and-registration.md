# Events and registration

_Last updated: 2026-12-14_

## Rider event list

- Events are available from the authenticated drawer alongside Tour.
- The app lists events for the rider's tour participations and places the active tour first. Links to **Upcoming tours** (`OPEN`) and **Past tours** (`COMPLETED`, `ARCHIVED`) follow it.
- Tour registration events (`participantScope = APPLICANT`) are not listed in Events or on Home; they appear only in the [Join a Tour journey](tours-and-registration.md#join-a-tour-registration). Applicants without a Rider ID are not treated as tour participants.
- An occurrence can span several days; its card shows the date range. Outside an activity's window, as reported by the backend, the activity cannot be marked complete or opted out and the card says when it is open.
- Each event shows its name, type, location, and whether occurrence registration is required.
- Event details show activities in `sequenceNo` order, mandatory markers, and occurrences by date and sequence number with status.

## Occurrence registration

- The event bootstrap provides caller-aware registration and resolved self-service permissions for `PLANNED` and `ACTIVE` occurrences that have not ended. The rider progress registration list supplies effective registration state for listed occurrences outside that bootstrap window.
- For events with registration enabled, every occurrence shows Registered or Not registered. Register and Un-register are available only while that occurrence is `PLANNED`.
- For events without registration, show **All tour riders participate** and do not present registration actions.
- Refresh bootstrap and rider progress after registration mutations, on pull-to-refresh, and when the details screen regains focus.

## Participation and progress

- Participation controls are available only for `ACTIVE` occurrences and, when registration is enabled, only for registered riders.
- Show each activity's progress as Complete, Opted out, or Pending. Mark records with `method === 'SELF_SERVICE'` as **Self**.
- Show Mark complete and Opt out only when the bootstrap's occurrence-level activity permission is `selfServiceAllowed: true`. Show Opt out only when the activity allows it.
- When `variantOptions` is present, require an option selection before Mark complete. Submit the selected option to the Rider API.
- Show Cancel for an existing caller progress record only while bootstrap still permits self-service and the record ID is present. Refresh after cancellation so the action can be repeated when the record is absent.
- Activities without a resolved self-service permission remain status-only. The app does not reconstruct event/activity/occurrence permission inheritance, activity assignments, prerequisites, or sequence policy; the API enforces those rules.
- On failed mutations, map registration, occurrence, permission, ownership, duplicate, prerequisite, and option errors to clear messages, then refresh bootstrap/progress.
- Do not add QR scanning or baggage custody/reconciliation to the Rider App. Baggage reconciliation is staff functionality in the Management App.

## Payment activities

See [Payments](payments.md) for the full rules.

- An activity that needs payment shows its amount and description, and the rider's payment status: Paid, Pending, Failed (retry), Refunded, Partly refunded, Expired, Cancelled or Reversed. Completed payment records show a **Paid** badge instead of **Self**.
- Show **Pay ₹X** instead of Mark complete when payments are on for the tour, bootstrap reports the activity as self-service (`selfServiceAllowed`) and open (`windowOpen`), and the rider has no paid or pending payment for it. Mark complete is never shown for a payment activity; Opt out stays available when the activity allows it, except while a payment is pending.
- A pending payment offers **Check status** and, while the activity is still payable, **Resume payment**.
- When payments are off for the tour, show the amount with **Pay at the organizer's desk** and no Pay action.
- Records created by a payment have no Cancel action.
- After a payment completes, refresh bootstrap and progress so the next activities update.