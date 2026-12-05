# Bulsa

A little room for what matters.

Bulsa is an offline budget tracker for Android. You record money by hand, plan spending and track savings. Your records stay on your phone. Bulsa has no account, no bank connection and no cloud sync.

## Features

- Wallets, income, expenses, transfers with optional fees, and balance corrections.
- Activity history with search, filters and spending by category.
- Monthly spending limits, category limits and spending plans for custom dates.
- One savings goal with an optional target date.
- Backup and restore with a review step and a safety copy.
- Light, dark and system appearance.

See [features](docs/features.md) for the full list and limits, and the [user guide](docs/user-guide.md) for how to use them.

## Download

Latest: **Bulsa 1.2.4** (Android build 9).

[Download the APK from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/latest).

Open the APK on your phone and follow the prompts. If Bulsa is already installed, install it as an update to keep your records. See [release notes](RELEASE_NOTES.md) for what changed.

## Run locally

Needs Git, Node.js 22.13 or newer, and npm.

```sh
npm ci
npx expo start
```

Use an Android development build. Expo Go does not work, because Bulsa has its own native backup module. See the [Expo development-build guide](https://docs.expo.dev/develop/development-builds/introduction/).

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

## Tech stack

Expo SDK 58, React Native 0.88, Expo Router, expo-sqlite and TypeScript.

## Docs

- [User guide](docs/user-guide.md)
- [Features and limits](docs/features.md)
- [Release notes](RELEASE_NOTES.md)

## License

[MIT](LICENSE)
