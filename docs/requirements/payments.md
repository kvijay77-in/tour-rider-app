# Payments

_Last updated: 2026-12-14_

Riders pay for event activities (for example the tour fee and add-ons) and for payment requests from the organizers, with UPI on their phone. The backend owns every payment rule, amount and status; this app shows them and starts payments. The approved end-to-end design is the backend's [payments solution design](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/misc/payments-solution-design.md), and the backend [payments requirements](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/requirements/payments.md) and [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md) are the contract.

## Scope

- UPI only, through the **Intent** flow: the app hands the payment to a UPI app on the phone (for example Google Pay, PhonePe or Paytm) and comes back. INR only. iOS and Android only.
- The gateway provider is not chosen yet. The app supports the backend's **mock** provider in dev and test, and is built so that the real provider needs only a new Gateway module.
- Not in scope: cards, net banking, wallets, payment links, QR payment, instalments, coupons, PDF receipts and saved payment methods.

## Modules

- Payment code is organized as **Payment Foundation** (screens, payment status, the switch), **Payment Integration** (a launcher interface that hides the provider) and **Payment Gateway** (provider-specific launchers).
- Foundation never calls a provider SDK directly. The launcher is chosen from the `provider` named in the session the backend returns.

## Switch

- The app reads the payment configuration (on/off, mode, merchant display name) at start-up, when the tour context changes and on pull-to-refresh. Each tour also reports whether payments are enabled for it.
- When payments are off (platform or tour), the app hides **Pay** and the Payments screen's pay actions. Activities that need payment show the amount with **Pay at the organizer's desk**. Payment history and receipts stay readable.
- A build or environment without a payments API address behaves as if payments are off, and has no Payments screen.
- The backend enforces the switch on every payment; the app never relies on its own copy.

## Paying for an activity

- Event details and **My registration** show, for each payment activity, the amount and description, and the rider's payment status: Paid, Pending, Failed (retry), Refunded, Partly refunded, Expired, Cancelled or Reversed.
- **Pay ₹X** is shown only when payments are on for the tour, the backend reports the activity as self-service, eligible and open, and there is no paid or pending payment for it. The backend checks everything again when the payment starts.
- Optional activities that allow opt-out keep the **Opt out** action, except while a payment is pending. An opted-out activity is not payable. **Mark complete** is never offered for a payment activity.
- The app sends only which activity to pay for, never an amount.
- After a successful payment the activity shows as completed (with a **Paid** badge), and the next activities follow the existing rules. Records created by a payment cannot be cancelled by the rider.

## Paying a request

- Requests from the organizers (purpose, amount, expiry, notes) appear on the **Payments** screen and as a **Payment due** card on Home while unpaid. The card also covers unpaid open payment activities of the tour context. It is shown while **Payments** is in the menu (see below); otherwise the activities alone show that payment is at the desk.
- A request can be paid until it expires or is cancelled.

## Payment flow and status

- Starting a payment opens the UPI app chosen by the rider (or the provider's screen). When the rider returns, the app shows **Payment status** and checks the result with the server for up to about two minutes.
- The UPI app's own result is only a hint: the app shows success only when the server reports the payment as paid.
- When the result is still unknown, the app says so and that the payment will be confirmed automatically. The rider can leave the screen at any time; **Payments** and the activity always show the server's state.
- A payment that is still pending can be resumed with **Resume payment**, for example after leaving the UPI app without paying. It reopens the same payment, and the app tells the rider to resume only if they did not complete it in the UPI app.
- A failed or cancelled payment can be retried. While a payment is still pending, a retry first checks the existing payment, so the rider is not charged twice.

## Payments screen and receipts

- **Payments** lists what is due (open requests and unpaid payable activities) and the payment history for the tour context, with an **All tours** view. An open request on another tour can be paid from All tours.
- **Payments** is in the menu when payments are on for the tour context, or the rider has payment history.
- A **Receipt** shows what was paid for, the amount, the date, the UPI reference (UTR), the masked VPA and any refunds.
- Riders see only their own payments.

## Notifications

- Payment notifications (success, failure, request, request cancelled, due reminder, refund processed) open the related payment, receipt or Payments screen.

## Mock provider (dev and test)

- When the backend returns a session with `provider = mock`, the app shows a **Mock UPI app** screen with Success, Failure, Pending, Cancel and Timeout choices. Choosing one asks the backend to send the matching signed mock callback.
- The mock launcher ships in both the Test and Production builds, because the store reviewer account uses the dev backend. It is used only when the backend says `provider = mock`, which a production backend can never return.

## iOS

- iOS has no generic UPI app chooser; the provider's SDK opens specific UPI apps, which must be declared in the app configuration. The Integration module hides this from the screens.

See [Events and registration](events-and-registration.md) and [Tours and registration](tours-and-registration.md).
