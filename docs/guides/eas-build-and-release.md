# EAS build and release guide

_Last updated: 2026-12-20_

This is the step-by-step reference for setting up, submitting and distributing the three rider apps with Expo Application Services (EAS). The design and its reasoning are in [App variants and environments](../design/app-variants-and-environments.md). Test and Production store builds run from the deployment workflow; its prerequisites, settings and steps are in the [deployment guide](deployment.md). `develop` builds Test (profile `test`, EAS environment `preview`) and `main` builds Production (profile `production`, EAS environment `production`). Dev is built manually; see [Dev builds](deployment.md#dev-builds).

| Variant | Build profile | EAS environment | Identifier | Store track |
|---|---|---|---|---|
| Dev | `development`, `development-store`, `localpreview` | `development` | `com.tourrider.app.dev` | None; TestFlight / Play internal for temporary external testing |
| Test | `test` (`adhoc` for emergencies) | `preview` | `com.tourrider.app.test` | TestFlight external / Play internal |
| Production | `production` | `production` | `com.tourrider.app` | TestFlight → App Store / Play closed (alpha) → production |

OTA updates (EAS Update) are **not** used. Every change ships as a new build.

## 1. Prerequisites

- Node.js LTS and npm. Run `npm ci` in the repository.
- An Expo account that is a member of the `kvijay77.in` owner, plus an Apple Developer Program membership and a Google Play developer account.
- Do **not** install Expo CLI or EAS CLI globally. Use `npx`:

```bash
npx eas-cli@latest login
npx eas-cli@latest whoami
```

The examples below write `eas` for brevity; run them as `npx eas-cli@latest <command>`. Alternatively you can use `alias eas="npx eas-cli@latest"` to avoid typing `npx eas-cli@latest` each time. Add it to your shell configuration file (e.g., `.bashrc` or `.zshrc`).

## 2. Link the EAS project (once)

```bash
eas init
```

`eas init` creates or links the `tour-rider-app` project under the `kvijay77.in` owner. Replace `<EAS_PROJECT_ID>` in `app.json` (`expo.extra.eas.projectId`) with the project ID it prints, and commit the change. Push notifications are skipped while the placeholder is still there.

`eas.json` uses `"appVersionSource": "remote"`, so EAS stores build numbers. Set the starting values once for each platform and profile. All variants share the project, and each identifier has its own counter:

```bash
eas build:version:set -p ios --profile development-store
eas build:version:set -p android --profile development-store
eas build:version:set -p ios --profile test
eas build:version:set -p android --profile test
eas build:version:set -p ios --profile production
eas build:version:set -p android --profile production
```

`autoIncrement` then increments the build number on each store build. The user-visible version is `expo.version` in `app.json`; raise it for each release.

### Check the variant locally

```bash
npx expo config --type public                        # Tour Rider (Dev), com.tourrider.app.dev, tour-rider-app-dev
APP_VARIANT=test npx expo config --type public       # Tour Rider (Test), com.tourrider.app.test, tour-rider-app-test
APP_VARIANT=production npx expo config --type public # Tour Rider, com.tourrider.app, tour-rider-app
```

`dev` is the default when `APP_VARIANT` is unset; an unknown value fails. Check `name`, `scheme`, `ios.bundleIdentifier`, `android.package`, `icon` and `extra.appVariant`.

## 3. Store records (one per identifier)

### App Store Connect

The `com.tourrider.app.dev` record already exists (Apple ID `6823939084`). For **each** of `com.tourrider.app.test` and `com.tourrider.app`:

1. Certificates, Identifiers & Profiles → Identifiers → register the App ID with the **Push Notifications** capability.
2. App Store Connect → Apps → **+ New App**: platform iOS, name ("Tour Rider (Test)" / "Tour Rider"), bundle ID, SKU.
3. Copy the **Apple ID** (App Information → General) into `eas.json`: `submit.test.ios.ascAppId` replaces `<ASC_APP_ID_TEST>`, and `submit.production.ios.ascAppId` replaces `<ASC_APP_ID_PROD>`.
4. Under the version → App Store → Version Release, choose **Manually release this version**.
5. Complete App Privacy. Declare account deletion support.

### Google Play Console

The `com.tourrider.app.dev` listing already exists. For **each** of `com.tourrider.app.test` and `com.tourrider.app`:

1. **Create app** with the same name as above; choose App and Free.
2. Complete **App content**: privacy policy, app access (give the demo login from §8), ads, content rating, target audience and **Data safety**. Under Data deletion, declare in-app account deletion and add the **web link** where users can request deletion.
3. Turn on **Managed publishing** (Publishing overview) so approved releases go live only when you choose.
4. Set up the testers lists for Internal testing (Test app) and Closed testing (Production app).

## 4. Credentials

Let EAS manage credentials. Review them with `eas credentials`.

**iOS**
- The distribution certificate and provisioning profiles are created on the first `eas build -p ios`, one profile per bundle ID. Inspect or regenerate them with `eas credentials -p ios`.
- **App Store Connect API key** (`.p8`, role **App Manager**): Users and Access → Integrations → Keys. Upload it with `eas credentials -p ios` → App Store Connect API Key, so that `eas submit` runs without prompts. Never commit `.p8` files (they are git-ignored).
- **APNs key:** one key is shared by the team's apps. Attach it to every bundle ID in `eas credentials -p ios` → Push Notifications.

**Android**
- **Upload keystore:** EAS generates one per package on the first build. Download a backup with `eas credentials -p android` → Download credentials, and store it securely outside the repository.
- **Play App Signing:** accept Google-managed signing when you create the first release. The EAS keystore is then the upload key.
- **Google service account** for `eas submit`: create it in Google Cloud and grant it **Release** permissions (release to testing tracks and production) in Play Console → Users and permissions. Upload the JSON key with `eas credentials -p android` → Google Service Account.
- **FCM:** create a separate Firebase Android app for each package (`com.tourrider.app.dev`, `com.tourrider.app.test` and `com.tourrider.app`). Upload the **FCM V1 service-account key** with `eas credentials -p android` → Push Notifications (FCM V1), once per package.
- **`google-services.json`:** store it as an EAS **file** variable with `sensitive` visibility, per environment. The command checks that the file is for the right package. `preview` can be written only from the `develop` branch and `production` only from `main`:

```bash
make eas-google-services EAS_ENV=development FILE=google-services.dev.json
make eas-google-services EAS_ENV=preview FILE=google-services.test.json
make eas-google-services EAS_ENV=production FILE=google-services.prod.json
```

Do not use `secret` visibility: builds compiled on your own machine (`make build-local-apk`) cannot read secret variables. These files are git-ignored (`google-services*.json`). Keep only the Dev file locally, as `google-services.json`, for `make prebuild-android`.

## 5. Environment variables

The Dev app uses the EAS environment `development`, the Test app `preview` and Production `production`. The EAS free plan has no custom environment names, so the Test environment cannot be renamed. `EXPO_PUBLIC_*` variables are bundled into the app; treat them as public configuration, never as secrets.

For `preview` and `production`, the deployment workflow syncs the backend `EXPO_PUBLIC_*` values, including the reviewer variables in `production` and the optional payments URLs, from the tour-data-api SSM handover before every build; see [EAS environment sync](deployment.md#eas-environment-sync) for the full variable table. Do not set them by hand: the next run overwrites them. For `development`, run `make eas-sync` yourself. Set only this by hand:

| Variable | `development` (Dev) | `preview` (Test) | `production` |
|---|---|---|---|
| `GOOGLE_SERVICES_JSON` (file, sensitive) | `.dev` Firebase file | `.test` Firebase file | prod Firebase file (§4) |

Each variable must belong to one environment only. A variable linked to several environments takes the same value in all of them, and writing it changes all of them. The sync splits such variables automatically; when you add a variable by hand, select a single environment.

The `eas.json` profile sets `APP_VARIANT`, `EXPO_PUBLIC_SUBSCRIPTION_MODE`, `EXPO_PUBLIC_LOG_LEVEL`, `EXPO_PUBLIC_API_DEBUG_GET` and, when used, `EXPO_PUBLIC_ORGANIZER_ID` and `EXPO_PUBLIC_ORGANIZER_NAME`, so do not create them in EAS environments.

Inspect the environments:

```bash
eas env:list development --format long
eas env:list preview --format long
eas env:list production --format long
```

## 6. `eas.json` reference

| Profile | Purpose | Key settings |
|---|---|---|
| `development` | Dev client for daily development | `developmentClient`, internal, APK, `environment: development`, `APP_VARIANT=dev`, `LOG_LEVEL=DEBUG` |
| `development-store` | Dev app store build for temporary external testing | `extends: development`, no dev client, store, app bundle, `autoIncrement`, `LOG_LEVEL=INFO` |
| `localpreview` | Standalone Dev APK compiled on your machine (`--local`) | internal, APK, `environment: development`, `APP_VARIANT=dev`, `LOG_LEVEL=WARN` |
| `test` | Test app store build | store, `environment: preview`, `autoIncrement`, `APP_VARIANT=test`, `LOG_LEVEL=WARN` |
| `adhoc` | Emergency iOS/Android internal build of the Test app | `extends: test`, `distribution: internal` |
| `production` | Production app store build | store, `environment: production`, `autoIncrement`, `APP_VARIANT=production`, `LOG_LEVEL=WARN` |

| Submit profile | iOS | Android |
|---|---|---|
| `development-store` | `ascAppId` of the Dev app → TestFlight | `track: internal`, `releaseStatus: completed` |
| `test` | `ascAppId` of the Test app → TestFlight | `track: internal`, `releaseStatus: completed` |
| `production` | `ascAppId` of the Production app → TestFlight | `track: alpha` (closed testing), `releaseStatus: draft` (roll out in Play Console) |

## 7. Build and submit

Run the deployment workflow on `develop` for the Test app or on `main` for Production. The [deployment guide](deployment.md) covers the prerequisites, the [first run](deployment.md#first-test-run) (including the manual first Android upload), the [inputs](deployment.md#running-a-deployment), the [store tracks](deployment.md#store-submission) and [terminal builds for emergencies](deployment.md#emergency-builds-of-test-and-production). Review the build logs and the build's environment-variable summary before each release; EAS Submit does not replace human review of the target app and release track.

> **The first Android upload for each package must be manual.** Google Play does not accept API uploads until the app has one release. Run the workflow with `platform=android` and `submit` off, download the `.aab` from the EAS build page, and upload it in Play Console → Testing → Internal testing (Test app) or Closed testing (Production app). After that, `--auto-submit` works.

### Emergency iOS ad hoc build (Test app)

Use this only when TestFlight is unavailable, for example while Beta App Review is pending for an urgent fix.

```bash
eas device:create                       # register tester devices (share the link)
eas build -p ios --profile adhoc        # internal distribution, Test app identity
```

Share the install link from the build page. Devices must be registered before the build.

## 8. Verify a build

- The home screen name and icon match the variant. The Test app shows **Tour Rider (Test)**, the TEST icon, and a red **TEST** strip on every screen. The Dev app shows **Tour Rider (Dev)** and an orange **DEV** strip.
- The startup log (INFO) prints `Variant: dev|test|production, API host: …`. Check that the host is the API of that environment.
- Sign in with a tester account (Test app → Test pool) or a real rider account (Production → Prod).
- Production only: sign in with the reviewer email. Expect Test data and **no** strip. Sign out and sign in as a normal rider; expect Prod data.
- Push notifications arrive on each variant.
- Test app, with payments on in Dev: pay a test activity, choose **Success** in the **Mock UPI app** (no money moves) and see **Paid** on Payment status and in **Payments**. On Production, repeat this with the reviewer account.
- Profile → **Delete my account** shows the warning, asks for the password, and shows the offline message when the device is offline. Try this with a throwaway account only.

## 9. Tester distribution

**iOS (TestFlight)**
1. App Store Connect → Test app → TestFlight → create an **External** group (e.g. "Riders").
2. Fill in **Test Information**: what to test, feedback email, and the **Test-pool demo login** for Beta App Review.
3. Add the build to the group. The first build of each version goes through Beta App Review. Invite testers by email or a public link.
4. TestFlight builds expire after **90 days**; rebuild before then.

**Android (Play internal testing)**
1. Play Console → Test app → Testing → Internal testing → Testers: create an email list (up to 100).
2. Share the **opt-in link**. Testers accept it, then install from Play.

**Android closed test before going live (Production app, D13)**
1. Play Console → Production app → Testing → Closed testing (alpha): add at least **12 testers** and share the opt-in link.
2. Keep at least 12 testers opted in for **14 continuous days**, testing against **Prod**.
3. Apply for production access (Dashboard → Apply for production).
4. After approval, **clean up Prod**: remove test tours, enrolments and accounts created during the closed test.

## 10. Store review submission

- **Apple:** App Store Connect → Production app → version → select the build → App Review Information. Enter the reviewer email and password (a Test-pool user) and a note: "This account signs in to our review environment. Profile → Delete my account demonstrates account deletion." Submit, then **release manually** after approval.
- **Payments, when on in Dev:** add to the note: "Payments on this account use a test provider and no money moves: choose Success in the Mock UPI app. They pay for a physical tour and its add-ons, so in-app purchase does not apply." Keep Dev in `MOCK` mode until the review is over (see [choosing or changing the provider](../design/payments.md#choosing-or-changing-the-provider)).
- **Google:** Production app → Production → create a release from the closed-track build (promote), then send changes for review. Managed publishing lets you choose when it goes live.

## 11. Release checklist

- [ ] `expo.version` raised in `app.json`.
- [ ] Deploy workflow run on `develop`; its sync table checked. `REVIEW_*` are set only in `production`.
- [ ] Test build on TestFlight and Play internal, verified by testers against the Test backend.
- [ ] A mock payment verified on the Test build (§8), and Dev left in `MOCK` mode for the store review.
- [ ] App Privacy and Data safety answers still match what the app shows, including payment history.
- [ ] `develop` merged to `main`; Deploy workflow run on `main` from the **same code**; install check (§8) done.
- [ ] Reviewer account exists in the Test pool and its password works. **Re-create it if it was deleted**, for example through Delete my account.
- [ ] Review notes and demo login updated in App Store Connect and Play App access.
- [ ] Data safety deletion web link still reachable.
- [ ] No TestFlight build that testers rely on is close to its 90-day expiry.
- [ ] Manual release / managed publishing: publish once both stores have approved.

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| Deploy workflow fails (resolve, AWS read, EAS sync, CI credentials) | See [Deployment troubleshooting](deployment.md#troubleshooting). |
| No **Pay** button or **Payments** menu item | See [Deployment troubleshooting](deployment.md#troubleshooting). |
| `eas build` asks for a project or fails with a projectId error | Run `eas init` and replace `<EAS_PROJECT_ID>` in `app.json`. |
| Build uses the wrong backend | Check the sync table in the run summary, the profile's `environment` in `eas.json` and `eas env:list <env>`. The startup log shows the API host. |
| App shows the wrong strip, or none | Check `APP_VARIANT` in the build profile and `npx expo config --type public`. Locally, check that `EXPO_PUBLIC_ENV_BANNER` is not `off`. |
| `eas submit` Android fails with "package not found" | The first upload must be manual (§7). |
| `eas submit` iOS asks for the app | Set `ascAppId` in `eas.json` for that submit profile. |
| Duplicate build number rejected | `eas build:version:set` for that platform/profile, then rebuild. |
| No push on Android | `GOOGLE_SERVICES_JSON` is missing for that environment, or the FCM V1 key is not uploaded for that package. |
| No push on iOS | The APNs key is not attached to that bundle ID, or the Push capability is missing on the App ID. |
| Reviewer sees Prod data or cannot sign in | `EXPO_PUBLIC_REVIEW_*` is incomplete in `production` (routing is then off), or the reviewer user is missing from the Test pool. |
| TestFlight build no longer installs | 90-day expiry. Build and submit again. |
