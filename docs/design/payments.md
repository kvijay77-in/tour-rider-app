# Payments design

_Last updated: 2026-12-14_

How the Rider App shows and starts payments. Requirements: [Payments](../requirements/payments.md). The backend owns every rule, amount and status; its [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md#payments) is the contract and its [payments design](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/payments.md) describes the server side.

## Modules

| Module | Holds | Location |
|---|---|---|
| Foundation | Screens, components, payment status, the switch | `src/screens/payments/`, `src/components/payments/`, `src/context/PaymentsContext.tsx`, `src/hooks/` (`usePayments`, `useStartPayment`, `useOrderStatus`, `useDueItems`, `useAllPayments`, `useTourPaymentSwitch`), `src/services/api/paymentsApi.ts`, `src/services/payments/startPayment.ts`, `src/utils/paymentPresentation.ts`, `src/utils/paymentPolling.ts`, `src/types/payment.ts` |
| Integration | `PaymentLauncher` interface and launcher registry | `src/services/payments/integration/` |
| Gateway | One launcher per provider, with any provider-specific screen | `src/services/payments/gateway/<provider>/` |

```mermaid
flowchart LR
  subgraph Foundation
    S["Screens: Payments, PaymentStatus, PaymentReceipt"]
    C["Components: PayButton, PaymentStatusBadge,<br/>PaymentAmount, PaymentDueCard"]
    SP[startPayment]
    X[PaymentsContext]
    A[paymentsApi]
    P[paymentPresentation]
  end
  subgraph Integration
    L["PaymentLauncher<br/>launch(session, context) returns ClientOutcome"]
    R["registry by session.provider"]
  end
  subgraph Gateway
    M["mock launcher + MockUpiApp"]
    F["provider launcher"]
  end
  S & C --> X --> A
  S & C --> P
  S & C --> SP --> A
  SP --> R --> L
  M & F -. implement .-> L
  M -->|simulate| A
  A -->|Payments Rider API| BE[(Backend)]
```

**Dependency rule.** Foundation imports only the Integration interface and its types. `integration/index.ts` registers the gateway launchers. The Mock UPI app screen lives in the mock's folder because it is provider-specific; `AppNavigator` mounts it. Gateway modules may use shared utilities such as the amount formatter.

## Base URL and configuration

Payment calls go to the **Payments Rider API**, which has its own base URL and takes the same rider-pool JWT as the Rider API.

| Setting | Source |
|---|---|
| Primary profile | `EXPO_PUBLIC_PAYMENTS_API_BASE_URL`, or `paymentsApiBaseUrl` in the subscription config (trailing slashes removed) |
| Reviewer profile | `EXPO_PUBLIC_REVIEW_PAYMENTS_API_BASE_URL` |
| EAS sync | SSM parameter `payments-api-endpoint`, an optional mapping in `tools/backend-config.mjs` |

- `apiClient` keeps named base URLs (`main`, `payments`): `setApiBaseUrl(url, name)` and `getApiBaseUrl(name)`, with `main` as the default. A request selects the payments API and adds headers such as `Idempotency-Key` through its options. Retries send the same headers.
- [Reviewer routing](app-variants-and-environments.md#6-runtime-routing) always sets both URLs together. An empty review payments URL clears the payments URL, so a reviewer session never calls the primary payments API.
- **No payments URL means payments are off:** no Pay, no Payments menu item or screen, and no payment calls. A payment activity still shows its amount with **Pay at the organizer's desk**.

## PaymentsContext

`PaymentsContext` (hook `usePayments`) is mounted in `AppNavigator` next to `TourContext`.

| Member | Holds or does |
|---|---|
| `config` | `{ enabled, mode, merchantDisplayName }` from `GET /v1/payments/config` |
| `isConfigured` | A payments base URL exists |
| `paymentsEnabledFor(tour)` | `isConfigured`, `config.enabled` and `tour.paymentsEnabled` |
| `hasHistory` | `GET /v1/payments/me?limit=1` returned an order or a `nextToken` |
| `tourPayments` | The tour context's orders, from `GET /v1/tours/{tourId}/payments/me` |
| `ordersFor(tourId)`, `refreshTourPayments(tourId)` | Orders of a tour that is not the tour context (Join a Tour, All tours). The refresh also reloads the history check, and is what runs after a payment |
| `refresh()` | Reloads the configuration, history check and tour orders (pull-to-refresh) |

- The configuration, history check and tour orders load after sign-in (once the rider has a profile and the tour context is resolved), on a tour context change and on pull-to-refresh (Home, Events, Payments). Tour orders and the history check reload after a payment.
- A tour context change clears the loaded orders before the new tour's are read.
- A configuration error means payments are off. A failed history check or order read keeps what was already loaded. Both are logged and never block the app; the pull-to-refresh spinner does not wait for them.
- A tour's `paymentsEnabled` arrives with the tour data, so it changes when the tour is reloaded, not on `refresh()`. When a payment is refused with `PAYMENTS_DISABLED`, the app refreshes and also reloads the tour.
- For a tour that is not the tour context, `useTourPaymentSwitch` reads the tour. While it cannot be read, neither Pay nor the desk message is shown.
- State is in memory only and is cleared on sign-out and account deletion.

## API adapter

`paymentsApi` offers `getPaymentConfig`, `createActivityOrder`, `createAttempt`, `getOrder`, `listTourPayments`, `listAllPayments` and `simulateMockOutcome`, with errors as `ApiError`.

- `listAllPayments` is paged (`limit`, `nextToken`); Payments loads further pages on request.
- Order and attempt creation send an `Idempotency-Key`: a UUID v4 from `newIdempotencyKey()` (`src/utils/idempotency.ts`, using `crypto.getRandomValues`). One key is created per rider action and reused only for `apiClient`'s automatic retry of that action.
- Order and attempt creation retry once (network error, timeout, 429 or 5xx), so that a rate limit or gateway error reaches the rider in seconds.
- The app sends which activity to pay for, never an amount.

## Launcher interface

```ts
interface PaymentLauncher {
  provider: string;
  launch(session: PaymentSession, context: LaunchContext): Promise<ClientOutcome>;
}
```

- `LaunchContext` carries `tourId`, `orderId`, `title`, `amountPaise` and `merchantDisplayName`. `session.payload` is passed to the launcher unchanged.
- `ClientOutcome` is `SUCCESS`, `FAILURE`, `PENDING`, `CANCELLED` or `UNKNOWN`. It is only a hint: the result shown to the rider is always the server's order status.
- The rest of the app imports from `integration/index.ts`, which registers the available launchers (`registerLauncher`), so they are all in place when one is looked up. `getLauncher(provider)` throws `UnsupportedPaymentProviderError` for an unknown provider, and the app shows **Please update the app to pay**.

## Pay flow

`startPayment` creates the order (or an attempt for an existing order), runs the launcher for `session.provider` and opens **Payment status**, unless that screen started the payment. Screens call it through `useStartPayment`, which allows one payment at a time, shows errors and refreshes the tour's payments.

```mermaid
sequenceDiagram
  autonumber
  participant U as Rider
  participant E as Event details or My registration
  participant SP as startPayment
  participant API as paymentsApi
  participant L as PaymentLauncher
  participant G as UPI app or Mock UPI app
  participant ST as PaymentStatus screen
  U->>E: Pay ₹X
  E->>SP: tourId, eventId, occurrenceId, activityId
  SP->>API: create order with Idempotency-Key
  API-->>SP: order and session
  SP->>L: launch(session)
  L->>G: open (mock: modal screen)
  G-->>L: return
  L-->>SP: ClientOutcome
  SP->>ST: open with tourId, orderId
  loop until final or about 2 minutes
    ST->>API: get order
  end
  ST-->>U: Paid, Failed (retry) or Still processing
  ST->>E: on close, refresh bootstrap, progress and payments
```

## Resume and retry

Both call `POST /v1/tours/{tourId}/payments/orders/{orderId}/attempts` with a new idempotency key. The backend allows one attempt at a time per order, so neither creates a second charge by itself.

| Action | Offered when | Result |
|---|---|---|
| **Resume payment** | Order `IN_PROGRESS`, latest attempt `INITIATED` or `PENDING`, payments on for the tour | `200`: the same session, which reopens the UPI app. `201`: the old session was over, so a new one opens |
| **Retry** | Order `OPEN` after a `FAILED` or `EXPIRED` attempt | `201`: a new attempt |

- Resume covers a rider who left the UPI app, or closed the Mock UPI app, without finishing. It is offered on **Payment status**, on the activity and next to **Check status**.
- With Resume the app says: **Resume only if you did not complete the payment in your UPI app.**
- An `UNKNOWN` attempt has no Resume or Retry; only the status can be checked.
- On an activity, Resume also needs the activity to be payable (see below). The backend repeats its checks for every attempt.
- `409 ALREADY_PAID` shows the order as paid. `409 PAYMENT_STATE_CHANGED` keeps polling. Both open or stay on **Payment status**, without an error message.
- On the Payments screen, a pending activity of another tour has only **Check status**; Resume is then on Payment status.

## When Pay is shown

`paymentPresentation` implements this as pure functions. Due items (Payments and Home) come from the unfiltered event bootstrap, which includes `APPLICANT` events, together with rider progress and the tour's orders. A bootstrap activity's `payment` block is on the occurrence's entry for it (`activeOccurrences[].activitySelfService[]`). The order for an activity is the one in the tour's orders with the same `occurrenceId` and `activityId`.

```mermaid
flowchart TD
  A{"Activity has a payment block<br/>in bootstrap?"} -->|no| N[Normal activity rules]
  A -->|yes| O{Order for the activity}
  O -->|PAID| PD["Done with Paid or refund status"]
  O -->|IN_PROGRESS| IP["Pending: Check status,<br/>Resume payment if allowed"]
  O -->|EXPIRED, CANCELLED or REVERSED| X["Status label, no Pay"]
  O -->|none or OPEN| B{Payments enabled for the tour?}
  B -->|no| D["Amount and Pay at the organizer's desk"]
  B -->|yes| C{"Occurrence ACTIVE, registered,<br/>selfServiceAllowed, windowOpen,<br/>eligible for applicants"}
  C -->|no| S["Amount and state: Upcoming,<br/>Closed or Not eligible"]
  C -->|yes| Y["Pay ₹X, or Retry after a failure.<br/>Opt out if allowed"]
```

- Due items are the open, unexpired requests, the pending payments and the activities open to the rider. Opted-out, completed and paid activities are left out, and so are activities of tour events for a rider without a Rider ID. With payments off they are listed with the desk message.
- If the rider's records cannot be read, no activity is listed as due, so that nothing opted out appears; requests and pending payments still are.
- **Mark complete** is never offered for a payment activity. **Opt out** follows the existing rules, and an opted-out activity is not payable.
- A record with `paymentOrderId` shows **Paid** and has no **Cancel**.
- "Registered" applies where the event requires registration, as for other activities.

## Status labels

| Server state | Label |
|---|---|
| `status` `PAID` | Paid |
| `IN_PROGRESS` | Pending |
| `OPEN` with a latest attempt `FAILED` or `EXPIRED` | Failed – retry |
| `OPEN` otherwise | Due, or Expired for a request past `expiresAt` |
| `displayStatus` `REFUNDED`, `PARTLY_REFUNDED` | Refunded, Partly refunded |
| `EXPIRED`, `CANCELLED`, `REVERSED` | Expired, Cancelled, Reversed |

Amounts are integers in paise, shown by `formatPaise` in rupees with Indian grouping and two decimals (for example `₹1,23,456.50`).

## Status polling

**Payment status** reads the order when it opens, when the app returns to the foreground (`AppState` `active`) and after a launcher resolves. It then waits 2, 3, 5, 8 and 13 seconds, then 15 seconds at a time, for up to about 2 minutes (`paymentPolling`). Each read is made without `apiClient` retries. Polling stops when the screen loses focus, or when the order is not found (403 or 404). An open order that was never attempted shows **Payment due** and is not polled.

```mermaid
stateDiagram-v2
  [*] --> InProgress: open, foreground or launcher resolved
  InProgress --> Paid: order PAID
  InProgress --> Failed: attempt FAILED or EXPIRED and order OPEN
  InProgress --> Closed: order EXPIRED, CANCELLED or REVERSED
  InProgress --> StillProcessing: about 2 minutes passed
  StillProcessing --> InProgress: Check again
  InProgress --> InProgress: Resume payment
  StillProcessing --> InProgress: Resume payment
  Failed --> InProgress: Retry
  Paid --> [*]
  Closed --> [*]
```

**Still processing** says: **We are confirming your payment. You will be notified.** The backend completes it later, and Payments and the activity show the server's state.

## Screens and navigation

`PaymentStatus`, `PaymentReceipt` and `MockUpiApp` are modal screens above the drawer, so Events, Join a Tour, Home, Payments and notifications share them. `PaymentStatus` and `PaymentReceipt` take `tourId` and `orderId`.

| Screen | Content |
|---|---|
| **Payments** (drawer) | **This tour** and **All tours** views (route parameter `view`, or `tourId`: All tours when it is not the tour context). **Due** lists open requests, pending payments and, for the tour context, unpaid payable activities; a pending item has **Check status** and, when allowed, **Resume payment**. **History** holds the orders not listed as due; its items open the receipt. An open request on another tour is paid from All tours, after reading that tour to check `paymentsEnabled`; with no tour, no Pay. All tours loads 20 orders, more on request. Pull-to-refresh |
| **Payment status** | The states above, with Resume, Retry, **View receipt** and **Done**. On close it asks the opener to refresh |
| **Receipt** | Title, tour, amount, status, date, UTR, masked VPA and refunds, read from the server each time |
| **Home** | **Payment due** card (`PaymentDueCard`) for the due items of the tour context, including an `OPEN` tour context; opens Payments. Shown only while the Payments menu item is: with payments off and no history there is no screen to open, and the activities show the desk message |
| **Event details**, **My registration** | Payment activities: see [Events](events.md#payment-activities) |

The **Payments** drawer item is shown when the payments URL is configured and either payments are enabled for the tour context or `hasHistory` is true. History and receipts stay readable when payments are off.

Payment notifications open the Receipt or Payments screen; see [Notifications](notifications.md#routing).

## Mock gateway

- The `mock` launcher opens **Mock UPI app**, a full-screen modal labelled **MOCK – no real money** with the merchant name, title, amount and accessible choices: Success, Failure, Pending, Cancel and Timeout.
- A choice closes the screen, then the launcher calls `POST /v1/payments/mock/simulate` and maps the choice to a `ClientOutcome`. If the call fails the outcome is `UNKNOWN`.

| Choice | Simulated `outcome` | `ClientOutcome` |
|---|---|---|
| Success | `SUCCESS` | `SUCCESS` |
| Failure | `FAILURE` | `FAILURE` |
| Pending | `PENDING` | `PENDING` |
| Cancel | `CANCEL` | `CANCELLED` |
| Timeout | `TIMEOUT` (the attempt expires) | `FAILURE` |

- **Close**, Android back or sign-out leaves the screen without a choice: `CANCELLED`, and nothing is sent, so the attempt stays pending and can be resumed. **Cancel** is different: it fails the attempt.
- The screen returns the choice to the launcher with `completeMockPayment(launchId, choice)`; route parameters carry only what it shows. It is a contained modal, so the Test app's TEST strip stays visible.
- The mock ships in the Test and Production builds, because the store reviewer uses the dev backend. It runs only when the session says `provider = mock`, which a production backend never returns.

## Choosing or changing the provider

The provider is not chosen yet. This section applies when it is, and again whenever it changes.

The backend decides which provider is used (its `mode` and the merchant's `provider`), and each session names it. The app only needs a launcher for that name, so the provider-specific code stays in the Gateway module; screens, `PaymentsContext`, `paymentsApi` and the status handling do not change.

### What a launcher must do

- Use exactly the backend's provider name as `PaymentLauncher.provider`.
- Work from `session` and `LaunchContext` only. Anything else the provider needs (an order token, a public key, a deep link) comes in `session.payload`, so ask the backend for it. No provider keys or secrets go in the app or in EAS variables.
- **Always settle.** A promise that never resolves leaves Pay busy and locks the other Pay buttons. Resolve when the rider is back in the app; use `UNKNOWN` when the result is not known. The result shown comes from the server, so the outcome is only a hint.
- Cope with being given the same session again, which is what **Resume payment** does.
- Send nothing about the result to the backend; the provider's callback does that. Only the mock calls `simulate`.
- Never log the payload, UTR or VPA.

### What to change in the app

| Where | Change | Needed |
|---|---|---|
| `src/services/payments/gateway/<provider>/` | The launcher, and a screen if the flow needs one of ours | Always |
| `src/services/payments/integration/index.ts` | `registerLauncher(...)`; keep the mock | Always |
| `tests/services/payments/` | Outcome mapping, cancel and failure tests for the launcher | Always |
| `package.json` | The provider's SDK. It needs approval as a new library. The repository rules allow only open-source, free libraries, so a proprietary SDK needs an explicit exception | With an SDK |
| `app.json` `plugins`, or `app.config.ts` | The SDK's config plugin | With native setup |
| `app.config.ts`, `ios.infoPlist.LSApplicationQueriesSchemes` | URL schemes of the UPI apps to be opened (iOS has no app chooser) | When UPI apps are opened on iOS |
| A config plugin adding Android `<queries>` | Package visibility for the `upi` scheme | When UPI apps are opened on Android |
| Return URL given to the provider | The scheme differs per variant (`tour-rider-app`, `tour-rider-app-dev`); use the running build's | If the provider returns by deep link |
| `AppNavigator`, `AppStackParamList`, `navigationRef` | Register the launcher's screen, as for `MockUpiApp` | With a screen of our own |
| `LaunchContext` and `startPayment` | A further value from the order that the launcher needs | Rarely |
| `startPayment` messages | A new backend error code | Rarely |

Without an SDK, a launcher can open the session's UPI intent URL with `expo-linking`, which is already a dependency, if the provider supports that. It gets no result back, so it resolves `UNKNOWN` when the rider returns.

### What the backend needs first

A provider adapter, the merchant's `provider` and credentials, and an allowed `mode`: `SANDBOX` in Dev, `LIVE` in Prod (see the backend [payments design](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/payments.md)). **Keep Dev in `MOCK` mode while a store review is running:** the reviewer signs in to Dev from the Production app (see [app variants](app-variants-and-environments.md#6-runtime-routing)).

### Order of rollout

A build without the launcher for a session's provider shows **Please update the app to pay**. The attempt has already been created by then, so the payment stays pending until that session expires (15 minutes by default). **Release the app before switching the backend.** The app has no forced update and no over-the-air updates, and native code needs a new store build (raise `expo.version`); it does not run in Expo Go, so develop with a development build.

First provider:

1. Backend adapter in Dev, `SANDBOX` mode.
2. Add the launcher and test on iOS and Android: success, failure, cancel, leaving the app and returning, and resume.
3. Release the Production app with the launcher.
4. Configure Prod (`LIVE`) and turn payments on.

Changing provider:

1. Add the new launcher and **keep the old one**.
2. Release the build with both and give riders time to update.
3. Switch the merchant's `provider` on the backend. New attempts use the new provider. An attempt already pending stays with the old one, and Resume can still return its session, so the old launcher is still needed. Switching back is possible while it is shipped.
4. In a later release, when no attempt of the old provider can still be pending, remove its launcher, SDK and native settings.

Past orders and receipts are not affected: nothing shown about them is provider-specific.

### Documents to update

[Requirements](../requirements/payments.md) (Scope), this section, the [rider's guide](../user-guide/README.md) (which UPI apps work), the [development guide](../guides/development.md) (running against `SANDBOX`) and the [release checklist](../guides/eas-build-and-release.md#11-release-checklist), including the store privacy answers for any SDK that collects data.

## Errors

After an error the app refreshes the order, bootstrap and progress.

| Code | Rider sees |
|---|---|
| `PAYMENTS_DISABLED` | Payments are off; pay at the organizer's desk |
| `ALREADY_PAID` | Already paid; the paid state is shown |
| `ORDER_NOT_PAYABLE` | This payment can no longer be made |
| `PAYMENT_NOT_REQUIRED` | This activity no longer needs payment |
| `PAYMENT_STATE_CHANGED` | The payment is being confirmed; check the status |
| `PAYMENT_RATE_LIMITED` | Too many tries; wait for `retryAfterSeconds` |
| `PAYMENT_GATEWAY_ERROR`, `PAYMENT_PROVIDER_NOT_CONFIGURED` | The payment service is unavailable; try later |
| Eligibility and event errors | The same messages as other activity actions |
| No launcher for the session's provider | Please update the app to pay |
| Server and network failures | [Request failures](#request-failures) |

Messages are chosen by `errorCode`: after a retry `ApiError.message` is only the HTTP status.

### Request failures

`src/utils/requestErrorPresentation.ts` words the failures that are not a business rule. Payments, events, registration, self check-in, documents and receipts share it, and a screen's own error codes come first. Only a request that got no response mentions the connection.

| Failure | Rider sees |
|---|---|
| `NETWORK_ERROR` (no response, or timeout) | The server could not be reached; check your connection |
| `INTERNAL_ERROR` or another 5xx | Something went wrong on our side; contact the organizers if it continues |
| 502, 503, 504 | The service is temporarily unavailable |
| 429 | Too many requests; wait a moment |
| 401 | The session has expired; sign in again |
| 403 | No permission; contact the organizers |
| `CONFIG_ERROR` | The feature is not set up in the app |

## Privacy

- Payment data is never cached on the device: nothing in SQLite or SecureStore. The server is the authority and there is no offline mode.
- Sessions, UTRs and VPAs are not logged. The VPA is shown only as the masked value the server returns.
- Riders see only their own payments; the backend enforces it.
