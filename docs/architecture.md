# Architecture

How Bulsa is built, and why. For tables and columns, see [data model](data-model.md). For past choices, see [decisions](decisions.md).

## Summary

Bulsa is an Expo (SDK 58) React Native app written in TypeScript. It targets Android. All data lives on the phone in SQLite. There is no server, no account and no network use for records.

## Folder map

| Folder | What lives there |
|---|---|
| `src/app/` | Screens. Expo Router turns each file into a route. `(tabs)/` holds Overview (`index.tsx`), Wallets, Budgets and Activity. |
| `src/components/` | Reusable UI: forms, review popups, pickers, cards, the tab bar. |
| `src/hooks/` | React state over storage: `use-ledger`, `use-monthly-limit`, `use-savings`, `use-transaction-undo`, theme. |
| `src/lib/` | Pure logic: money parsing, balances, activity order, budgets, backup parsing, validation. No React and no SQLite. |
| `src/storage/` | SQLite reads and writes, and schema migrations (`database.ts`). |
| `src/services/` | File work for backups and restore safety copies. |
| `src/constants/` | Colors, theme and fonts. |
| `modules/bulsa-backup/` | Small Kotlin Expo module that opens Android's "create file" picker for saving backups. |
| `checks/` | Plain Node test scripts. |

## Layers

```mermaid
flowchart TD
  Screens["Screens<br/>src/app"] --> Components["Components<br/>src/components"]
  Screens --> Hooks["Hooks<br/>src/hooks"]
  Components --> Hooks
  Hooks --> Lib["Pure logic<br/>src/lib"]
  Hooks --> Storage["Storage<br/>src/storage"]
  Storage --> Lib
  Storage --> SQLite[("bulsa.db")]
  Services["Services<br/>src/services"] --> Lib
  Services --> Files[("Backup files")]
```

Rules:

- `lib/` stays pure, so `checks/` can test it under plain Node.
- Screens never call SQL. They go through hooks or `storage/`.
- Money is an integer number of centavos everywhere. Text is parsed with `parseAmountToCentavos` and shown with `formatCentavos` (`src/lib/money.ts`).

## Storage

- Two SQLite files:
  - `bulsa.db` holds financial records.
  - `bulsa-settings.db` holds display preferences (name, appearance, intro status, wallet order, limit-card toggle). Kept apart so resets and restores never touch them.
- Every database call goes through `withDatabase()` in `src/storage/database.ts`. It runs calls one at a time per file. A write runs inside one transaction, so it saves fully or not at all.
- Migrations use `PRAGMA user_version`. Each step runs in a transaction. The app refuses to open a database newer than it knows (currently version 11).

## A money change

Every change to money follows the same path: form, review, then save.

```mermaid
sequenceDiagram
  participant U as User
  participant F as Form screen
  participant L as lib (preview)
  participant S as storage
  participant DB as SQLite
  U->>F: Enter amount, wallet, date
  F->>L: Build preview (balances before/after)
  F->>U: Show review screen
  U->>F: Confirm
  F->>S: Save (edits, deletes, adjustments, resets pass a preview signature)
  S->>DB: One transaction
  S-->>F: Refused if data changed since the preview
```

For edits, deletions, adjustments, resets and restores, the save carries a signature of what the review showed. If records changed after the review, storage refuses the save and the user reviews again.

Total Budget adjustments recheck that signature and the exact split before writing. Every selected wallet's adjustment is written in the same database transaction. If any write fails, the whole split is rolled back.

## Undo

Deleting one expense or income keeps an in-memory Undo (`src/lib/transaction-undo.ts`). It lasts until dismissed or the app closes. `activity_order` keeps the deleted record's position, so Undo puts it back in place. Bulk deletes and resets have no Undo.

## Backup and restore

1. Export: read all financial tables, write version 5 JSON (`src/lib/backup.ts`), save through the Kotlin picker or the share sheet.
2. Import: size check (10 MB), strict parse with an allowlist of tables and columns, versions 1 through 5 accepted.
3. Review: show current and incoming counts. User types `RESTORE`.
4. Safety copy: write current records to `Bulsa-Before-Restore-*.json` in app storage (`src/services/restore-safety.ts`). If this fails, nothing is replaced.
5. Replace all financial tables in one transaction, then read them back and compare. On any mismatch, nothing is replaced.

## Platforms

- Android is the only shipped target. Builds use EAS (`eas.json`, `preview` profile makes an APK).
- Files ending in `.android.tsx` or `.web.tsx` swap in per platform.
- The web build is a development preview. Backup and restore are disabled there.
- Expo Go can preview Bulsa and uses a folder picker for saving Android backups. A development build is needed to test Bulsa's custom backup file picker. See the [emulator guide](emulator-scripts.md).
