# Rider's guide

_Last updated: 2026-12-20_

Welcome! This guide helps you find your way around the rider app on iOS and Android. If you help test the app, you may have two apps installed: **Tour Rider (Test)** shows a red **TEST** strip at the top of every screen and uses test data only, while **Tour Rider** is the live app for the real tour. Your tour organizer can tell you where to get the app and which account to use.

## Get the app and sign in

Get the app link from your organizer. Open it, choose **Sign Up** if you need a new account, enter your email address and a password, then enter the confirmation code sent to your email. If your organizer already created an account for you, choose **Log In** instead.

Sign in with your email and password. If you were given a temporary password, the app asks you to set a new one before you can continue. If you cannot remember your password, tap **Forgot Password**, request a code by email, and enter it with your new password. Once signed in, use **Change Password** in the menu to change it using your current password.

```mermaid
flowchart LR
    Open["Open the app"] --> Account{Have an account?}
    Account -->|No| Signup["Sign Up and confirm email"]
    Account -->|Yes| Login["Log In"]
    Signup --> Login
    Login --> Profile["Complete your profile"]
    Profile --> Home
```

> 📸 **Screenshot:** Login and sign-up

## Complete your profile

If your profile is missing or needs more information, the app opens the profile form before Home. Fill in the fields marked as required and save. The fields you see may vary. Open **View Profile** from the menu or tap your profile card on Home to see or update your details. You can choose a profile picture from your photo library; allow photo access when prompted.

> 📸 **Screenshot:** Profile creation and profile picture

## Home and your tours

Home shows your profile card, a **Tour** card, a **Training Challenge** card and your latest notifications. When you have something to pay, a **Payment due** card lists it; tap it to open [Payments](#payments). When you are enrolled on the active tour and a ride is scheduled for today, Home also shows the **Today's ride check-in** panel. Tap **Tour** or choose it from the menu to see your current tour, if available, then upcoming tours and past tours. Use the tour selector to find a tour, then tap a ride to see its details. If you have not been enrolled, you may see “No tours available right now” or no active tour.

The ride details show the planned route, distance, expected times and stages such as **Start**, **Pit Stop** and **Finish**. When your organizer uploads a tour elevation image, it appears above the selected tour's ride list. Home's Tour and Training Challenge images also come from the active tour's uploads. Images require an internet connection; use **Retry** if loading fails. An upcoming or past tour can also be selected to view its rides and available tour elevation image. An upcoming tour's rides can still change. A past tour marked **Cancelled** did not take place.

For a registered ride, the app checks whether your check-in history has records when you open the ride. With records, choose **Ride info** or **Check-In**. Without records, the ride opens directly to **Ride info**; the check-in status affordance explains that no records are currently available. Unregistered rides open directly to Ride info.

> 📸 **Screenshot:** Home and tour selector
>
> 📸 **Screenshot:** Ride details and tour elevation

### Choosing your tour

When more than one tour is running or open for registration, the app asks you to choose your tour right after you sign in. Tap a tour and then **Continue**. Tours you are registered for show **Registered**. Tick **Remember my selection** to skip this step next time: the remembered tour opens automatically whenever you sign in on this phone. Otherwise you choose again each time you sign in. If your remembered tour ends or closes, the app asks you to choose again.

To change tour later, open the menu and tap **Switch Tour**. Tours open for registration are listed after running tours and marked **Open**, with your pre-registration status if you have pre-registered. Your current tour is marked **Current** and your remembered tour **Default**. Choose a tour, tick **Remember my selection** if you want it to open automatically, and tap **Switch tour**. The app returns to Home with the new tour. The menu always shows the name of your current tour. **Switch Tour** only appears while more than one tour is running or open for registration.

When the current tour is open for registration, Home shows a **Pre-registration** card instead of the tour cards: your pre-registration ID and status with **View my registration**, or **View tour and pre-register** if you have not pre-registered yet. The Tour screen lists the tour's rides, Events lists its registration events, and check-in becomes available once the tour starts. Tap an event to see its details and steps, even before you have pre-registered.

### Tour dashboard

A tour dashboard page is **not reachable from the current menu**. Today's check-in actions are available from the Home panel and today's Check-In view when the active tour and organizer-configured permissions allow them. Personal statistics on the dashboard are a placeholder.

> 📸 **Screenshot:** Tour dashboard (when available)

## Join a tour

Open the menu and tap **Join a Tour** to see the tours that are open for registration, and the tours you have already registered for.

1. **Find a tour.** Tap it to see its dates, description and the registration period.
2. **Pre-register.** Tap **Pre-register**, answer any questions and confirm. You get a **pre-registration ID** (for example P12). This tells the organizers you are interested; it does not yet guarantee a place.
3. **Follow your status.** Open **My registration** to see your status and the steps with their dates. Steps marked **Handled by the organizers**, such as confirming your place, need nothing from you in the app.
4. **Pay the tour fee** when that step is open: tap **Pay** beside it (see [Payments](#payments)). If it says **Pay at the organizer's desk**, pay the organizers instead; they record it for you.
5. **Pick a roommate** when that step is open: enter the other rider's pre-registration ID and submit. You can change it while the step is open.
6. **Choose add-ons** when that step is open. An add-on with a price shows **Pay**, and you can **Opt out** of an optional one you do not want. Opting out here cannot be undone in the app; contact the organizers. For add-ons without a price, submit your choice; to remove your last remaining choice, contact the organizers.
7. **Withdraw** if you can no longer take part. This cannot be undone, and you cannot pre-register for the same tour again. Withdrawing does not refund what you have paid; ask the organizers.

When the organizers give you a **Rider ID**, you are registered. Until the tour starts, you can find it under **Upcoming Tours** on the **Tour** screen. Pull down to refresh if your status looks out of date.

You can pre-register, change your choices or withdraw only while the tour is open for registration. If a registration shows **Unavailable**, the tour cannot be viewed at present; contact the organizers.

| Status | What it means |
|---|---|
| Pre-registered | Waiting for the organizers to review |
| Confirmed | Your place is accepted; pay the tour fee in **My registration**, or as the organizers instruct |
| Wait-listed | You may be accepted later if a place opens |
| Not accepted | You are not taking part, unless the organizers say otherwise |
| Tour fee paid | Payment recorded; roommate and add-on choices may open |
| Registered | You have a Rider ID |
| Withdrawn | You left the registration |

> 📸 **Screenshot:** Join a Tour and My registration

## Payments

When your organizer has turned payments on, you can pay the tour fee, add-ons, paid activities and payment requests with UPI in the app. You need an internet connection.

**Where to pay.** Tap **Pay** beside an activity in **Events** or **My registration**, or open **Payments** from the menu. **Payments** appears in the menu when you can pay for your current tour, or you have paid before.

```mermaid
flowchart LR
    Pay["Tap Pay ₹"] --> UPI["Complete it in your UPI app"]
    UPI --> Status["Payment status"]
    Status -->|Paid| Receipt["View receipt"]
    Status -->|Failed| Retry["Tap Retry"]
    Status -->|Still processing| Later["Wait, or Check again"]
```

**After you tap Pay** the app hands you to your UPI app. Come back when you are done. **Payment status** then checks with the organizer's system for up to about two minutes. Only that result counts: what your UPI app says may arrive earlier.

- **Paid:** your payment was received. Tap **View receipt** if you want it.
- **Payment failed:** no money was taken for that attempt. Tap **Retry**.
- **Still processing:** the app says "We are confirming your payment. You will be notified." You can leave the screen; tap **Check again** later, or look in **Payments**.
- **Resume payment:** if you left your UPI app without paying, this opens the same payment again. **Resume only if you did not complete the payment in your UPI app.** If money left your account but the app still shows **Pending**, wait, and contact your organizer if it does not change.

**The Payments screen** has two views, **This tour** and **All tours**.

- **Due** lists what you have to pay, including requests from your organizer with a **Pay by** date. A payment already started shows **Check status**.
- **History** lists your other payments. Tap one for its receipt: what it was for, the amount, the tour, the date, the UPI reference (UTR), the masked UPI ID you paid from, and any refunds.

| Status | What it means |
|---|---|
| Due | Not paid yet |
| Pending | Started, not yet confirmed |
| Failed – retry | The last attempt did not go through |
| Paid | Received |
| Partly refunded, Refunded | The organizers returned some or all of it |
| Expired, Cancelled | A request that can no longer be paid |
| Reversed | The payment was taken back by the bank or provider; contact your organizer |

If you see **Pay at the organizer's desk**, payments in the app are off for that tour. Pay the organizers; once they record it, it shows **Paid**. You can still read your history and receipts. Refunds are arranged by the organizers. The app does not keep your payment details on your phone.

**Testing the app?** In **Tour Rider (Test)** a **Mock UPI app** screen marked **MOCK – no real money** replaces your UPI app. Choose **Success**, **Failure**, **Pending**, **Cancel** or **Timeout** to try each result. **Close** leaves the payment unfinished so that you can try **Resume payment**.

> 📸 **Screenshot:** Payments, Payment status and receipt

## Check-in status and history

The Check-In view shows the selected ride's records at the Start, Pit Stops and Finish. **Not Checked In** means no check-in is recorded yet; **Checked In** means at least one is recorded; **Not Riding** means you are not riding that day; **Quit Riding** means you have stopped the current ride. A stage without a recorded check-in does not mean you have completed that stage. Records made by tour staff show their staff method; permitted rider-created records show **Self**. Missing, empty or not-yet-available history is not an error. For today's ride only, the view may also show stage check-in, **Not Riding**, or **Quit Riding** actions based on the live ride and permissions set by the organizers. Confirm each action before it is sent. You can cancel your own eligible stage or Not Riding check-in and then check in again; records made by staff can also be cancelled when they belong to you and the permission remains active. For a missing or incorrect check-in, speak to tour staff.

### Quit Riding safely

> **Organisers' advice:** Wherever possible, quit at a Pit Stop so the team can record it for you and arrange safe transport for you and your bike. If you must quit on the road, contact the organisers immediately after confirming.
>
> **This cannot be undone from the app.** Only the organisers can cancel a Quit Riding check-in, after making sure you are safe to continue.

After Quit Riding is recorded, the app hides the other check-in actions. Contact the organisers if you need to resume riding; they must first make sure it is safe.

> 📸 **Screenshot:** Check-in status and ride history (when available)

## Events

Choose **Events** from the menu to see the events of your active tour, with links to your **Upcoming tours** and **Past tours**. Tour registration is not listed here; use **Join a Tour**. Each event shows its type, location and whether registration is required. Open an event to see its activities and scheduled occurrences.

When registration is required, each occurrence shows whether you are registered. You can **Register** or **Un-register** only while the occurrence is **Planned**. When registration is not enabled, all tour riders participate. For an **Active** occurrence, the app shows each activity as **Pending**, **Complete** or **Opted out**. Where the organizers allow self-service, you can mark an activity complete, select a required option, or opt out when that activity permits it. Your own self-service records are labelled **Self**. You can cancel an eligible record and repeat the activity after the refreshed status allows it.

Some activities are completed by paying. They show the price and, instead of **Mark complete**, a **Pay** button (or **Pay at the organizer's desk**). Once paid they are labelled **Paid** and cannot be cancelled. See [Payments](#payments). The event team may need to resolve sequence or prerequisite restrictions.

Event participation requires an internet connection. Baggage handling and baggage reconciliation are staff functions and are not available in the rider app.

## Tour and ride documents

When a tour or ride has documents, a **Documents** section appears on the Tour or Ride Details screen. If there are no documents, the section is hidden. Each item shows its title, filename and available file details. Tap the file button to download it; the app shows transfer progress, saves it in its private document storage, and opens the system share/view sheet so you can choose an available viewer. No public storage permission is needed. The app requests a fresh download link each time and retries once if a transfer fails. You need an internet connection.

The Tour Documents section includes the **Rider docket** when uploaded by your organizer, along with other available tour files. Downloads are not limited to PDF files; viewing a file requires an app that supports its format.

## Notifications and training

Home shows your latest notifications. Tap **Open notifications inbox**, the bell at the top, or **Notifications** in the menu to see more. Opening the inbox marks notifications as read. Tapping a payment notification opens its receipt or **Payments**. On a phone you may be asked for permission to show alerts; you can still read the inbox if you decline. If there is nothing new, the inbox may be empty.

The **Training Challenge** card and menu item open a “Coming soon” page. Tracking your training in the app is not available yet.

> 📸 **Screenshot:** Notifications inbox and Training Challenge

## Menu and sign out

Open the menu to see your current tour and find **Home**, **View Profile**, **Notifications**, **Training Challenge**, **Tour**, **Switch Tour** (when more than one tour is running or open for registration), **Events**, **Join a Tour**, **Payments** (when available) and **Change Password**. Use **Log out** in the menu or the sign-out icon in the top bar when you are finished, especially on a shared device.

> 📸 **Screenshot:** Drawer menu

## Delete your account

Open **View Profile** from the menu, scroll to the bottom and tap **Delete my account**. Read the warning and tap **Continue**. Enter your password and tap **Delete**. You need an internet connection; if you are offline, the app says "You need to be online to delete your account" and nothing is changed. When deletion is complete, you are returned to the login screen with "Your account has been deleted", and you can no longer sign in with that email and password.

Deleting your account removes your sign-in only. Your tour records held by your organizer are not removed; contact your organizer to ask for those to be deleted. If you use both the Test and the live app, delete the account in each app separately.

> 📸 **Screenshot:** Delete my account

## Questions and quick fixes

**I didn't receive my confirmation or reset code.** Check your spam folder and confirm that you entered the correct email address. Try again later or contact your organizer.

**I can't get past the profile form.** Complete every required field and check any message shown beside a field. Try again when you have a connection.

**I cannot see my tour or rides.** Make sure you are signed into the right account and ask your organizer whether your place has been confirmed. You can pull down to refresh the Tour page.

**A page is empty or won't load.** Check your connection and pull down to refresh where available. If the problem continues, contact your organizer.

**I don't see a Pay button.** Your organizer may not have turned payments on, or the activity is not open to you yet; it then says **Upcoming**, **Closed** or **Not eligible**. Pull down to refresh.

**I paid, but it still shows Pending.** Confirmation can take a while. Do not pay again: open **Payments**, tap **Check status** and wait. If money left your account and it stays unpaid, give your organizer the UPI reference from your UPI app.

**The app says "Please update the app to pay".** Install the latest version from the store.

**Where is today's dashboard?** That page isn't in the current menu. Today's check-in actions appear on Home or in the Check-In view only when you are enrolled on the active tour and the organizers' current ride settings allow them.
