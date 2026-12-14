# Notifications design

_Last updated: 2026-12-14_

`NotificationProvider` is the source for the inbox, unread badge and latest Home items; `useNotifications` exposes it to `NotificationBell`, `HomeScreen` and `NotificationsScreen`. The service reads notifications and unread counts through the shared authenticated client and marks all as read. If notification endpoints are unavailable (404/501), the context hides the badge without a noisy error.

On supported devices, `pushService` requests notification permission and registers a device with the backend. Push is not required to view the inbox. The backend owns targeting, storage and delivery behavior; consult the [API reference](https://github.com/kvijay77-in/tour-data-api/blob/main/docs/design/api-reference.md).

```mermaid
flowchart LR
    Backend["Backend notification service"] --> Inbox["notificationApi"]
    Inbox --> Context["NotificationContext"]
    Context --> Home["Home latest items"]
    Context --> Bell["NotificationBell badge"]
    Context --> Screen["Notifications inbox"]
    Device["Device permission"] --> Push["pushService device registration"]
    Push --> Backend
```

## Routing

`navigateForNotificationTarget` handles inbox taps and push responses. `tourId` comes from the target params, else from the notification.

| Target screen | Opens |
|---|---|
| `PROFILE` | View Profile |
| `TOUR` | Tour |
| `RIDE_DETAILS` (`rideId`) | Ride details |
| `TourRegistration`, and `RiderTours` from older rules | Join a Tour → My registration, with the tour list underneath |
| `PaymentReceipt` (`tourId`, `orderId`): payment succeeded, refund processed | Payment receipt |
| `Payments` (`tourId`, `orderId`): payment failed, requested, request cancelled, due reminder | Payments for that tour; the All tours view when it is not the tour context |
| Anything else, or required params missing | Inbox for push responses; no navigation from the inbox itself |

The two payment targets count as unknown in a build without a payments URL (see [payments](payments.md#base-url-and-configuration)). `Payments` also falls back while the menu has no Payments item (see [payments](payments.md#screens-and-navigation)); the screen picks This tour or All tours from the `tourId` it is given.
