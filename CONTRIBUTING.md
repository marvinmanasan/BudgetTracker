# Contributing to Bulsa

Thanks for helping. This page covers setup, checks, code rules and releases. Read [architecture](docs/architecture.md) and [data model](docs/data-model.md) first.

## Setup

Needs Git, Node.js 22.13 or newer, and npm.

```sh
npm ci
npx expo start
```

- On Windows, use the [emulator guide](docs/emulator-scripts.md) to start or close the Expo Go preview. Expo Go cannot load the local modules in `modules/`. Testing the backup file picker, ringer-aware sounds or the blank recent-apps preview requires a development build.

## Checks

Run all four before a pull request:

```sh
npm test
npm run lint
npm run typecheck
npx expo-doctor
```

The workflow in `.github/workflows/checks.yml` runs the first three on every pull request and on `main`.

About `npm test`:

- It runs every script in `checks/` with plain Node, up to four at a time, and prints the output of each one that fails. The timed checks run alone at the end.
- Logic checks load `src/lib` and `src/storage` code with fake SQLite or Expo modules.
- UI checks (`*-ui.cjs`) transpile a screen with TypeScript, mock React Native, and inspect the rendered tree. `checks/load-typescript.cjs` is the shared loader.
- To add a check: create `checks/<name>.cjs` using `node:assert/strict`. `checks/run-all.cjs` finds it by itself.
- To run one check: `node checks/<name>.cjs`. To run a few: `node checks/run-all.cjs money thread`.

## Branches and pull requests

- Branch from `main` with a descriptive name, such as `fix/backup-size-check` or `claude/readme-doc-links`. Avoid generic names.
- Keep one topic per pull request.
- Say what changed, why, and how you checked it.
- Update the docs in the same pull request when behavior changes: [user guide](docs/user-guide.md), [features](docs/features.md), and the [data model](docs/data-model.md) for schema changes. The privacy policy is in both `PRIVACY.md` and `src/constants/privacy.ts`. Change both, because `checks/privacy.cjs` compares them. Add an entry at the top of the [change log](docs/changes.md): what changed, why, checks and what is still open.

## Code rules

**Money and data**

- Money is always integer centavos. Parse with `parseAmountToCentavos`, show with `formatCentavos`. Never use floats for money.
- Every database call goes through `withDatabase()`. Writes run in one transaction.
- Every money change shows a review screen before saving. Edits and deletes pass the review's signature so stale reviews are refused.
- Schema changes add a new `user_version` step. Never edit an old step. Never invent missing data during a migration.
- Never change financial data in a way that cannot be shown first. Destructive bulk actions need typed confirmation.

**Structure**

- Pure logic goes in `src/lib/` with no React or SQLite imports, so it can be tested in Node.
- SQL lives only in `src/storage/`.
- Screens in `src/app/` stay thin. Shared UI goes in `src/components/`.
- Use the existing pieces: `BulsaButton`, `Field`, `BulsaScreen`, `CenteredPopup`, `useUI()` and theme colors from `src/constants/`.
- On Budgets and Savings, also reuse these:
  - `HeaderDeleteButton` for delete in a screen header. Pair it with a `ConfirmPopup` confirmation.
  - `SpendingProgress` for spending bars and `SavingsProgress` for savings bars.

  The layout rules are in the [change log](docs/changes.md).
- Use platform files (`.android.tsx`, `.web.tsx`) instead of large `Platform.OS` branches.

**UI and wording**

- Buttons and screen titles use Title Case, for example **Review Expense**.
- Give every control an `accessibilityLabel` and a touch target of at least 48.
- Explain effects in plain words: what changes, and what stays the same.
- Support Light and Dark, and large device text.

**Style**

- TypeScript, checked by `tsc` and Expo's ESLint config.
- Keep comments short and about *why*.

## Release

1. Bump `version` in `package.json` and `app.json`, and `android.versionCode` in `app.json`.
2. Run all checks.
3. Build the APK in one of two ways. Both need Bulsa's existing signing key: a new key breaks updates for current users.

   - **GitHub Actions** (no Expo build used). On the branch `github-apk-build`, set `SOURCE` (the full commit hash), `VERSION` and `BUILD` in `.github/workflows/apk.yml`, then push. The run signs the APK with the repository secret `BULSA_SIGNING` and refuses any other key. Download `Bulsa-X.Y.Z` from the run within 30 days. Never publish `not-for-install`.
   - **EAS**, with its stored signing credentials. Forks use their own Expo account.

     ```sh
     npx eas-cli@latest build --platform android --profile preview
     ```

   This APK is for phones (ARM) only. On an x86 emulator it closes at start; for one, build with EAS and `--profile emulator`. Never publish that larger build.
4. Install the APK as an update on a phone that has data. Check that it installs, opens, works offline, and keeps records after a restart. An Expo Go test is not enough, because Expo Go does not run the code in `modules/`.
5. Add an entry to [RELEASE_NOTES.md](RELEASE_NOTES.md).
6. Create a GitHub Release tagged `vX.Y.Z` and attach the APK.

See Expo's [APK build guide](https://docs.expo.dev/build-reference/apk/) and [version management](https://docs.expo.dev/build-reference/app-versions/).

## Security

Report security problems privately. See [SECURITY.md](SECURITY.md).
