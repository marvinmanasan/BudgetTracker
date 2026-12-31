# Bulsa

A little room for what matters.

Bulsa is an offline budget tracker for Android. You record money by hand, plan spending and track savings. Your records stay on your phone unless you save or share a backup. Bulsa has no account, no bank connection and no cloud sync.

## Features

This list describes the current source. It is version 3.2.0, which is not released yet. Check [release notes](RELEASE_NOTES.md) for what is in the downloadable APK.

- Wallets, income, expenses, transfers with optional fees, and balance corrections.
- Your own categories and income sources, each with an emoji from your keyboard.
- Activity with List, Summary and Calendar views, search, filters and spending by category.
- Monthly bills with reminders in the app and, if you turn them on, as phone notifications, optional limit warnings and low wallet amounts.
- Duplicate an expense or income for review, or start one from the Android app icon.
- Daily, weekly, monthly and custom-date spending limits with optional category limits.
- Multiple savings goals with optional target dates and separate contribution histories.
- Backup and restore with a review step and a safety copy, a reminder when a backup is due, and export to a spreadsheet.
- App Lock with your phone's fingerprint, face or PIN.
- Quick add with Undo, also as a home screen widget, a daily thread with stars for days within budget, and a countdown to payday.
- An alkansya for each savings goal, a 52-week ipon, a shareable month wrap, and patches to earn.
- Three themes, Leather, Denim and Capiz, in light and dark, with optional sounds and vibration.
- One layout that fits small and large phones, and sums in every amount field.

See [features](docs/features.md) for the full list and limits, and the [user guide](docs/user-guide.md) for how to use them.

## Download

Latest release: **Bulsa 3.1.0** (Android build 26): monthly bills, early limit warnings and low wallet amounts, your own way to save the 52-week ipon, a shorter Overview, Summary and Calendar in Activity, Compare months, Duplicate, and starting an entry from the app icon.

[Download the APK from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/latest).

Open the APK on your phone and follow the prompts. If Bulsa is already installed, install it as an update to keep your records. See [release notes](RELEASE_NOTES.md) for what changed.

## Run locally

Needs Git, Node.js 22.13 or newer, and npm.

```sh
npm ci
npx expo start
```

On Windows, use `npm run emulator` to preview Bulsa in Expo Go. Use `npm run emulator:close` when you finish. See the [emulator guide](docs/emulator-scripts.md) for setup and options.

Expo Go cannot load Bulsa's own Android modules. Use an Android development build to test the backup file picker, sounds that follow the ringer, the home screen widget, phone reminders for bills, and the blank recent-apps preview. See the [Expo development-build guide](https://docs.expo.dev/develop/development-builds/introduction/).

## Checks

```sh
npm test
npm run lint
npm run typecheck
npx expo-doctor
```

GitHub runs the first three on every pull request.

See [CONTRIBUTING](CONTRIBUTING.md) for building an APK and releasing.

## Tech stack

Expo SDK 58, React Native 0.88, Expo Router, expo-sqlite and TypeScript.

## Docs

For users:

- [User guide](docs/user-guide.md)
- [Features and limits](docs/features.md)
- [Release notes](RELEASE_NOTES.md)
- [Privacy policy](PRIVACY.md)

For contributors:

- [Contributing](CONTRIBUTING.md): setup, checks, code rules and releases.
- [Emulator guide](docs/emulator-scripts.md)
- [Architecture](docs/architecture.md)
- [Data model](docs/data-model.md)
- [Decision log](docs/decisions.md)
- [Change log](docs/changes.md): what changed, why and how it was checked.
- [Security](SECURITY.md)

## License

[MIT](LICENSE). Third-party software, fonts and sounds: [Credits](CREDITS.md) and, in the app, Settings → Credits and Licenses.
