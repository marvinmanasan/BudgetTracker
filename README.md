# Bulsa

A little room for what matters.

Bulsa is an Android-first budget tracker. It records money manually and stores financial records on your device.

## Features

These features describe the current source. See [release notes](RELEASE_NOTES.md) for features included in the downloadable APK.

- Wallets, income, expenses, transfers, balance corrections, and transaction history.
- Daily, weekly, monthly, and custom-date spending limits with optional category limits.
- Multiple savings goals with individual targets, deadlines, and contribution histories.
- Daily, weekly, monthly, and yearly summaries.
- Financial backup and restore with a review step.
- Light, dark, and system appearance.

See [features](docs/features.md) and the [user guide](docs/user-guide.md) for details and limitations.

## Android download

Latest build is Bulsa 1.2.4, Android version code 9. The internal APK completed cloud build and archive inspection; device installation, offline use, and runtime acceptance remain unverified. The artifact link expires December 17, 2026.

[Download Bulsa 1.2.4 APK](https://expo.dev/artifacts/eas/56Ga-H1cEw2_q0eh3d13a2QhBx2qSsTSMGznnaASZzo.apk) · [Build and verification details](RELEASE_NOTES.md#124--android-build-9).

Open the APK on Android and follow installation prompts. If Bulsa is installed already, install as an update to keep saved entries.

## Run locally

Requirements: Git, Node.js 22.13 or newer, and npm.

```sh
npm ci
npx expo start
```

Open the project in a compatible development build. Expo Go does not include every native module used by the app. See the [Expo development-build guide](https://docs.expo.dev/develop/development-builds/introduction/).

## Build an Android APK

The `preview` EAS profile creates an internal APK. Use your own Expo account and project credentials for a fork. Do not replace Bulsa's signing credentials when building an update for existing users.

```sh
git switch main
git pull --ff-only origin main
npm ci
npm test
npm run lint
npx tsc --noEmit
npx eas-cli@latest build --platform android --profile preview
```

Download the finished APK from the EAS build page. Install as an update, then verify installation, offline launch, and saved records after restart before publishing. See [Expo APK build guide](https://docs.expo.dev/build-reference/apk/) and [version management](https://docs.expo.dev/build-reference/app-versions/).

## Checks

```sh
npm test
npm run lint
npx tsc --noEmit
npx expo-doctor
```

## Project docs

- [User guide](docs/user-guide.md)
- [Feature list and limitations](docs/features.md)
- [Latest build and verification record](docs/build-checkpoint-2026-12-04.md)
- [Release notes](RELEASE_NOTES.md)
