# Tour Rider App

_Last updated: 2026-12-20_

The rider-facing React Native/Expo app for cycling tours. Riders can register for upcoming tours, pay the tour fee, add-ons and other charges with UPI when the organizers turn payments on (no real payment provider is chosen yet, so only the test provider works), manage their profile, see tour rides and ride details, read notifications and change their password. The Training Challenge page currently says “Coming soon.” A tour dashboard screen exists but is not linked from the current navigation.

- [Documentation](docs/README.md) — requirements, design and development/release guides
- [Rider's guide](docs/user-guide/README.md) — how to use the current app
- [Cycling Tour Management Platform](https://kvijay77-in.github.io/cycling-tour-platform/) — platform overview and shared [glossary](https://github.com/kvijay77-in/cycling-tour-platform/blob/main/docs/glossary.md)

For local development, run `make install`, `make env-local` (writes the dev backend values from AWS into `.env.local`) and `make start`. Run `make` to list all shortcuts. See the [development guide](docs/guides/development.md) and [app build guide](docs/guides/deployment.md). The app does not provision AWS resources; the backend owns the rider account pool and the authenticated HTTP API.

Related repositories: [tour-data-api](https://github.com/kvijay77-in/tour-data-api) (backend and infrastructure), [tour-mgmt-app](https://github.com/kvijay77-in/tour-mgmt-app) (organizer/crew app), and [cycling-tour-platform](https://github.com/kvijay77-in/cycling-tour-platform) (platform site).


## License
Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). Free for learning and non-commercial use. For commercial use, contact [kvijay77.in@gmail.com].