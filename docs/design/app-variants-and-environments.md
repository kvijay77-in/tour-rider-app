# App variants and environments (Dev / Test / Production)

_Last updated: 2026-12-20_

Status: **Approved — implemented in tour-rider-app** (tour-mgmt-app follows the same design separately). Changed on 2026-12-20 from two variants to three: the Test app moved to its own identifier and the Test backend, and the `.dev` identifier became the manually built Dev app.

## 1. Problem and approach

Testers are real riders and organisers who use the **same email** in test and in production. If the backend were chosen at runtime (a hidden "test mode" or routing by email), a tester could forget to switch and change live tour data. That risk is not acceptable.

The design uses **one codebase that builds separate apps**. The Dev app is for developers and reaches only the Dev backend. The Test app is for user testing before a release and reaches only the Test backend. The Production app reaches the Prod backend, except for the one store-reviewer account. Which backend you use depends on which app icon you tap, never on a setting you might forget.

```mermaid
flowchart LR
    Code["One codebase"] -->|"APP_VARIANT=dev + EAS development env (manual)"| DevApp["Tour Rider (Dev)<br/>com.tourrider.app.dev"]
    Code -->|"APP_VARIANT=test + EAS preview env"| Test["Tour Rider (Test)<br/>com.tourrider.app.test"]
    Code -->|"APP_VARIANT=production + EAS production env"| Prod["Tour Rider<br/>com.tourrider.app"]
    DevApp --> Dev["Dev pool + Dev API"]
    Test --> TestBE["Test pool + Test API"]
    Prod --> ProdBE["Prod pool + Prod API"]
    Prod -. "store-reviewer email only" .-> TestBE
```

## 2. Identifiers

| App | Variant | Bundle ID / package | Display name | URL scheme | Backend |
|---|---|---|---|---|---|
| tour-rider-app | Production | `com.tourrider.app` | Tour Rider | `tour-rider-app` | Prod; store-reviewer email → Test |
| tour-rider-app | Test | `com.tourrider.app.test` | Tour Rider (Test) | `tour-rider-app-test` | Test only (review routing off) |
| tour-rider-app | Dev | `com.tourrider.app.dev` | Tour Rider (Dev) | `tour-rider-app-dev` | Dev only (review routing off) |
| tour-mgmt-app | Production | `com.tourmgmt.app` | Tour Mgmt | `tour-mgmt-app` | Prod; store-reviewer username → Test |
| tour-mgmt-app | Test | `com.tourmgmt.app.test` | Tour Mgmt (Test) | `tour-mgmt-app-test` | Test only |
| tour-mgmt-app | Dev | `com.tourmgmt.app.dev` | Tour Mgmt (Dev) | `tour-mgmt-app-dev` | Dev only |

All variants of an app can be installed side by side on the same device. Each has its own icon files; the Dev icons are copies of the Test icons until the final artwork is ready.

## 3. Decisions

| # | Decision |
|---|---|
| D1 | Three apps per product (Dev, Test and Production), built from one codebase. The variant is chosen at build time by `APP_VARIANT` (`dev` \| `test` \| `production`). `dev` is the default, Production must be asked for explicitly, and an unknown value fails the build. Dev is built manually by developers; Test and Production are built by GitHub Actions. |
| D2 | EAS build values come **only from EAS environment variables**: the `development` environment holds Dev values, the `preview` environment holds Test values and the `production` environment holds Prod values. No `.env` files are committed; `.env.example` lists variable names only. |
| D3 | tour-mgmt-app: sharing the Test pool between testers and the reviewer is acceptable. |
| D4 | The store reviewer is **admin-created in the Test pool**. The Production app routes that exact email to Test, which keeps the reviewer out of Prod data. |
| D5 | tour-rider-app: sign-up and password reset **always use the primary pool**. The Review pool is only used when the reviewer signs in. |
| D6 | Rider testers sign themselves up in the Test pool using the Test app. The same email can exist in Dev, Test and Prod as independent Cognito users. |
| D7 | Every identifier has its own App Store Connect and Play Console records. The `.dev` records are kept for temporary external testing of Dev builds; the `.test` records are new. |
| D8 | iOS testers use **TestFlight external testing**. Ad hoc builds are for emergencies only. |
| D9 | Store builds only. **OTA updates (EAS Update) are deferred**: there is no `updates.url` and no `expo-updates`. |
| D10 | Local development runs as the Dev app, with backend values written to `.env.local` from SSM (`make env-local`). |
| D11 | Each Android package has its **own Firebase Android app and FCM credentials** (`google-services.json` per package, stored as an EAS file variable). The **APNs key is shared** across the team's iOS apps. |
| D12 | **Delete my account** deletes the Cognito user only. Backend data (profile, enrolments, check-ins) is untouched; backend PII deletion is a follow-up in tour-data-api. |
| D13 | Before the Production app goes live on Google Play, run a **closed test with at least 12 testers for 14 days against Prod**, apply for production access, then clean the test data out of Prod. |

## 4. Store compliance

**Apple**

- **2.1 App completeness:** give App Review a working demo account in the review notes. This is the reviewer email, which exists only in the Test pool. Re-create it if it has been deleted.
- **5.1.1(v) Account deletion:** apps that allow account creation must let users start account deletion in the app. This is provided by Profile → **Delete my account** (§8).
- **TestFlight** builds expire after **90 days**. External groups need **Beta App Review** for the first build of each version.

**Google Play**

- **Internal testing:** up to 100 testers, available without review, used for the Test app.
- **Data safety:** declare account deletion and provide a **web link** where users can request account deletion. The in-app action alone is not enough.
- **Personal developer accounts** created after November 2023 must run a **closed test with at least 12 opted-in testers for 14 continuous days** before they can apply for production access (D13).

## 5. Build configuration

| File | Role |
|---|---|
| `app.json` | Static config: `owner`, `slug`, `version`, `runtimeVersion` (`appVersion` policy), plugins, `extra.eas.projectId` (placeholder `<EAS_PROJECT_ID>` until `eas init`). There are no bundle IDs and no `updates.url`. |
| `app.config.ts` | Reads `APP_VARIANT` and sets `name`, `scheme`, `icon`, `ios.bundleIdentifier`, `android.package`, the adaptive icon, `android.googleServicesFile` (only when `GOOGLE_SERVICES_JSON` is set) and `extra.appVariant`. |
| `eas.json` | Build profiles `development` (dev client), `development-store` (store build of the Dev app), `localpreview` (APK compiled locally), `test`, `adhoc` (extends `test`, internal distribution) and `production`. Each profile sets `APP_VARIANT` and the profile-managed flags, and selects the EAS environment. Submit profiles `development-store` and `test` (Play internal track) and `production` (Play alpha/closed track). |
| `.github/workflows/deploy.yml` | Manual GitHub Actions workflow. `develop` builds the Test app, `main` the Production app; any other branch fails. It checks the code, reads the backend values from SSM, syncs the EAS environment, then starts the EAS build with optional `--auto-submit`. |
| `tools/backend-config.mjs` | Makes an EAS environment match tour-data-api's SSM handover (`/tour-data-api/<env>/rider/*`). It writes only changed variables, separates variables shared between environments, refuses `development` writes from CI, `preview` writes outside `develop` and `production` writes outside `main`, and supports `--dry-run`. It also uploads `google-services.json` and writes `.env.local` for local runs. |
| `Makefile` | Shortcuts for developers: code checks, local runs, backend values and Dev builds. Run `make` for the list. |

### EAS environment variable matrix

| Variable | `development` (Dev) | `preview` (Test) | `production` |
|---|---|---|---|
| `EXPO_PUBLIC_AWS_REGION`, `EXPO_PUBLIC_AWS_USER_POOL_ID`, `EXPO_PUBLIC_AWS_USER_POOL_WEB_CLIENT_ID` | Dev | Test | Prod |
| `EXPO_PUBLIC_TOUR_DATA_API_BASE_URL` | Dev | Test | Prod |
| `EXPO_PUBLIC_PAYMENTS_API_BASE_URL` (optional) | Dev | Test | Prod |
| `EXPO_PUBLIC_AWS_IDENTITY_POOL_ID` | not set (the backend has no identity pool) | not set | not set |
| `EXPO_PUBLIC_REVIEW_USERNAME` | not set | not set | reviewer email (GitHub variable `REVIEW_USERNAME`) |
| `EXPO_PUBLIC_REVIEW_AWS_*`, `EXPO_PUBLIC_REVIEW_TOUR_DATA_API_BASE_URL` | not set | not set | Test |
| `EXPO_PUBLIC_REVIEW_PAYMENTS_API_BASE_URL` (optional) | not set | not set | Dev |
| `GOOGLE_SERVICES_JSON` (file, sensitive) | `.dev` Firebase file | `.test` Firebase file | prod Firebase file |

Every row except `GOOGLE_SERVICES_JSON` comes from tour-data-api's SSM handover. The deploy workflow writes `preview` and `production` on each run; a developer writes `development` with `make eas-sync`. `APP_VARIANT`, `EXPO_PUBLIC_SUBSCRIPTION_MODE`, `EXPO_PUBLIC_LOG_LEVEL`, `EXPO_PUBLIC_API_DEBUG_GET` and, when used, `EXPO_PUBLIC_ORGANIZER_ID` and `EXPO_PUBLIC_ORGANIZER_NAME` are set by the `eas.json` profile, not the EAS environment. `EXPO_PUBLIC_*` values are embedded in the binary. They are public identifiers, **never secrets**.

The two payments variables come from the SSM parameter `payments-api-endpoint`. It is absent where the backend has no payments stack; the variable is then not set and the app treats payments as off.

Both variants include the **mock payment launcher**, because the store reviewer uses the Dev backend from the Production app. It runs only when the backend returns a `mock` session, which a Prod backend never does (see [payments](payments.md#mock-gateway)).

## 6. Runtime routing

`src/config/reviewAccess.ts` mirrors tour-mgmt-app. At startup `initBackendRouting()` remembers the primary profile from `subscriptionConfig.organizer`. Routing is **disabled (fail-safe)** if the reviewer username, the Review pool, client or API URL is empty. That is always the case in the Dev and Test apps.

| Action | Backend used |
|---|---|
| `login(email)` / `completeNewPasswordChallenge` | `routeBackendForLogin(email)` runs before sign-in. An exact, case-insensitive reviewer match applies the Review profile (`configureAmplifyForOrganizer` + `setApiBaseUrl`); anyone else gets the primary profile. It reconfigures only when the profile actually changes. |
| Successful reviewer sign-in | `review.active` is saved in SecureStore. |
| App start with a stored session | If `review.active` is set, the Review profile is applied **before** reading the session (`getCurrentUser` / `fetchAuthSession`). |
| `signUp`, `confirmSignUp`, `resetPassword`, `confirmResetPassword` | `routeBackendToPrimary()` runs first. |
| `logout` | Unregister push → `signOut` → clear `review.active` → primary. |
| `UserAlreadyAuthenticatedException` during sign-in | Sign out and retry once. |

`apiClient` keeps its module-level initialisation from the subscription config. `setApiBaseUrl()` / `getApiBaseUrl()` allow runtime changes. There are two named base URLs, `main` and `payments`; applying a profile sets both. A missing review payments URL does not disable routing: it clears the payments URL for the reviewer, so payments are off.

## 7. Environment banner

`EnvBanner` wraps the app. It shows a persistent strip in the top safe area above every screen: **DEV** (orange) in the Dev app and **TEST** (red) in the Test app, from `Constants.expoConfig.extra.appVariant`. Screens are laid out below it through a nested `SafeAreaProvider`. The strip is announced by screen readers. Production builds, including reviewer sessions, show no banner.

For clean screenshots, `EXPO_PUBLIC_ENV_BANNER=off` hides the strip and gives the same layout as Production. It is on by default and any other value keeps it on. Expo inlines the value when it bundles the app, so restart with a clean cache: `make start BANNER=off`. No `eas.json` profile sets it, and it must not be added to an EAS environment, so distributed Dev and Test builds always show the strip.

At startup the app logs the variant and API host at INFO level.

## 8. Delete my account

```mermaid
flowchart TD
    Tap["Profile → Delete my account"] --> Warn["Warning dialog"]
    Warn -->|Continue| Pw["Re-enter password"]
    Pw --> Reauth{"Re-authenticate with Cognito"}
    Reauth -->|Network error| Offline["'You need to be online to delete your account' — nothing changed"]
    Reauth -->|Wrong password| Pw
    Reauth -->|OK| Push["Unregister push token"]
    Push --> Del{"deleteUser()"}
    Del -->|Fails| Keep["Keep session, re-register push, show error"]
    Del -->|OK| Clear["Clear Remember-Me, review.active, active tour, profile definitions and tour history caches"]
    Clear --> Login["Login screen: 'Your account has been deleted'"]
```

- Re-authentication calls Cognito `InitiateAuth` (`USER_PASSWORD_AUTH`) against the **active** pool from `Amplify.getConfig()`. The current Amplify session is left alone and the returned refresh token is revoked straight away. This call is also the online check: if it cannot reach Cognito, nothing happens.
- Only the Cognito user is deleted. **Backend data is not changed** (D12).
- A reviewer who deletes the account deletes the Test reviewer user. Re-create it before the next submission.

## 9. Release process

1. Build and submit the Test app: run the **Deploy** workflow on `develop`. Testers receive it through TestFlight external groups and the Play internal track, and test against the Test backend.
2. When testing is done, merge `develop` to `main` and run the **Deploy** workflow on `main`. It goes to TestFlight and the Play closed (alpha) track.
3. Before the first go-live: run the Play closed test against Prod (12 testers × 14 days), apply for production access, then clean up Prod (D13).
4. Submit the Production app for review with the Test-pool reviewer credentials, then release manually.

The workflow setup and steps are in the [deployment guide](../guides/deployment.md); store, credential and tester steps are in the [EAS build and release guide](../guides/eas-build-and-release.md).

## 10. Risks

| Risk | Mitigation |
|---|---|
| Tester uses the Production app by mistake | Different name, icon and banner; the Dev and Test apps cannot reach Prod. |
| Wrong values in an EAS environment | The deploy workflow syncs them from SSM before every build and verifies the result; the run summary lists each variable's action. The startup log shows the API host. |
| A run writes another environment's values | The workflow maps `develop` → `preview` and `main` → `production`, and `tools/backend-config.mjs` refuses any other combination, including any CI write to `development`. The prod read role trusts `main` only. |
| Reviewer routing points at Prod | Review variables hold Test values only and exist only in the `production` environment. |
| Reviewer account deleted or expired | Release checklist: re-create the reviewer before each submission. |
| TestFlight build expires (90 days) | Rebuild the Test app at least every 90 days. |
| Backend PII remains after account deletion | Tracked as a tour-data-api follow-up; the Data safety web link handles requests meanwhile. |
| Push to the wrong app | Separate FCM per package; push tokens register with the backend the app is using. |
| Missing projectId or placeholder IDs | `eas init` replaces `<EAS_PROJECT_ID>`; push registration skips placeholder IDs. |

## 11. Implementation plan

1. EAS project setup: `app.json`, `eas.json`, `.env.example`. ✅
    - Deploy workflow with EAS sync from the SSM handover (`.github/workflows/deploy.yml`, `tools/backend-config.mjs`). ✅ First test run pending; prod pending the production AWS account.
2. `app.config.ts` and placeholder Test icons (`assets/icon-test.png`, `assets/adaptive-icon-test.png`). Replace them, and the Dev copies, with final "TEST" and "DEV" art. ✅ (art pending)
3. Store-reviewer routing and `AuthContext` wiring. ✅
4. Environment banner and startup logging. ✅
5. Delete my account plus unit tests. ✅
6. Operator steps: `eas init`, store records, credentials, EAS env vars, first builds (see the guide). ⏳
7. Follow-up: backend PII deletion in tour-data-api and a web deletion-request page. ⏳
