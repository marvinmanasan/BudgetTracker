# Data model

What Bulsa stores and how it fits together. Source of truth: `src/storage/database.ts` (schema) and `src/lib/backup.ts` (backup format).

## Rules for all tables

- Money columns end in `Centavos` and hold whole numbers. ₱1.25 is `125`. Limit: `Number.MAX_SAFE_INTEGER`.
- Dates are text `YYYY-MM-DD`. Months are `YYYY-MM`. Saved times are ISO text.
- Ids are text. Default wallets use ids like `wallet-cash`.
- Foreign keys are on and use `ON DELETE RESTRICT`. A wallet with records cannot be deleted.

## Files

| File | Holds |
|---|---|
| `bulsa.db` | All financial records (tables below). Schema version 19. It uses write-ahead logging, so the newest records can be in `bulsa.db-wal`: copy both files together. |
| `bulsa-settings.db` | One `preferences` row with JSON: display name, appearance, intro done, wallet order, last used wallets, show limit on expense form, sounds, vibration, App Lock, backup reminder dates, theme, hidden amounts, the two Overview switches, early warnings and the ones already shown, pocket fabrics, the last month wrap opened, whether the update cards were seen, Total Budget in a pocket or on a card, the size, phone reminders for bills, and the quick adds that were offered and not wanted. Not in backups. |
| `bulsa-choices.db` | Old file for custom choices. Read once during the v5 migration and left unchanged. |

## Tables in `bulsa.db`

| Table | One row is | Key columns |
|---|---|---|
| `wallets` | A wallet | `id`, `name`, `nameKey` (lowercase, unique), `included`, `hidden` |
| `transactions` | An expense or income | `type` (`expense`/`income`), `amountCentavos` (> 0), `category`, `date`, `paymentMethod`, `note`, `walletId`, `createdAt` |
| `balance_changes` | A starting balance or adjustment | `walletId`, `kind` (`opening`/`adjustment`), `deltaCentavos`, `targetCentavos`, `reason`, `date` |
| `transfers` | Money moved between two wallets | `fromWalletId`, `toWalletId` (must differ), `amountCentavos`, `date`, `note` |
| `activity_order` | The saved position of one record | `sequence`, `recordType` (`transaction`/`transfer`/`change`), `recordId` |
| `monthly_limits` | A month's spending limit | `month` (key), `limitCentavos` (≥ 0) |
| `category_allocations` | A category limit in a month | `month` + `category` (key), `limitCentavos` |
| `removed_monthly_limits` | Months excluded from legacy limit carry-forward | `month` (key) |
| `spending_limits` | Recurring or custom spending timeline | `id`, `cadence`, `startDate`, optional `endDate`, `limitCentavos`, `allocations` (JSON) |
| `budget_periods` | A custom-date spending plan | `title`, `startDate`, `endDate` (≥ start), `limitCentavos` |
| `savings_goals` | A savings goal | `title`, `targetCentavos` (> 0), `deadline`, `kind` (`goal`/`ipon`), `brokenOn` (nullable), `plan` (`any`/`same`/`grows`, ipon only), `startedOn` (null for an ipon from before version 19). The weekly amount of `same` and `grows` is worked out from `targetCentavos`. `any` has no target and stores 1. |
| `savings_contributions` | One savings record | `goalId`, `amountCentavos` (> 0), `date`, `note`, `week` (1–52 for an ipon week, else null) |
| `quick_adds` | A quick add chip | `name`, `nameKey` (unique), `category`, `amountCentavos` (> 0), `position` (0–5), `confirmed` (0 until its first price is chosen) |
| `no_spend_days` | A day marked as ₱0 | `date` (key), `createdAt` |
| `earned_patches` | A patch that was earned | `patchId` (key, one of 9), `earnedOn`, `sewnOn` (nullable) |
| `bills` | A monthly schedule | `id`, `name`, `amountCentavos` (> 0), `category`, optional `walletId`, `dueDay` (1–31), `remind`, `startMonth`, `createdOn`, optional `endedOn` |
| `bill_months` | One exception or payment for a bill and month | Key (`billId`, `month`), optional `movedTo`, `status` (paid, linked, skipped or null), `transactionId` required only for paid or linked rows. A unique index prevents reusing an expense. |
| `low_amounts` | One warning setting per wallet | `walletId` (key), `amountCentavos` (zero or more), `warn` (0 or 1) |
| `day_amounts` | The amount a finished day keeps | `date` (key), `amountCentavos` (zero or more). Written only when a change of a bill, its payment or a limit would have moved that day's amount |
| `payday` | The one payday schedule | `id` (always 1), `cadence`, `anchorDate`, `lowPerDayCentavos`, `showLowFirst` |
| `custom_choices` | A user-made category or income source | `kind` (`expense`/`income`), `name`, `nameKey` (unique per kind), `icon` (nullable; one emoji, or the id of an earlier ready-made icon), `previousNames` (nullable JSON list) |

Notes:

- A wallet has at most one `opening` row (unique index).
- A split Total Budget adjustment writes one `adjustment` row per wallet in a single transaction. Each row holds that wallet's signed change and final balance. The change uses the existing schema and backup format.
- A wallet's balance is its opening + adjustments + income − expenses ± transfers. It is computed, not stored (`src/lib/ledger.ts`).
- A transfer fee is a normal `transactions` expense with category `Transfer Fee`.
- `activity_order` is kept by triggers. Deleting an expense or income keeps its slot for Undo.
- Transactions store category names as text, so renaming a choice never rewrites history. `previousNames` lets a category limit still count spending saved under an old name.
- Renaming a category also renames it in current and future limits. Limits for finished periods keep the old name.
- A renamed category cannot be removed while a current or future limit uses it, because its earlier names would go with it.
- A month without a limit takes the last limit set before it when Bulsa is opened that month, unless a limit was deleted since. Skipped months stay empty.
- One ipon runs at a time, and each of its weeks is paid once (unique indexes).
- The thread, streaks, month wrap, amount per day and pocket notes are computed from the records, not stored. Only the amounts in `day_amounts` are kept: they stand in for the computed amount of those days, and spending on them still counts. The first saved amount of a day stays.
- Recurring `spending_limits` never overlap. A new one starts no earlier than the newest saved one.

## Relationships

```mermaid
erDiagram
  wallets ||--o{ transactions : "walletId"
  wallets ||--o{ balance_changes : "walletId"
  wallets ||--o{ transfers : "fromWalletId"
  wallets ||--o{ transfers : "toWalletId"
  monthly_limits ||--o{ category_allocations : "month"
  savings_goals ||--o{ savings_contributions : "goalId"
  bills ||--o{ bill_months : "billId"
  transactions ||--o| activity_order : "recordId"
  transfers ||--o| activity_order : "recordId"
  balance_changes ||--o| activity_order : "recordId"
```

`budget_periods`, `spending_limits`, `removed_monthly_limits`, `custom_choices`, `quick_adds`, `no_spend_days`, `earned_patches`, `day_amounts` and `payday` stand alone.

## Schema history

| Version | Change |
|---|---|
| 1–4 | Transactions, then wallets, balance changes, transfers, monthly limits, category allocations and savings. Default wallets added. |
| 5 | `custom_choices`, copied once from the old `bulsa-choices.db`. |
| 6 | `activity_order` and its triggers. |
| 7 | `budget_periods`; `savings_goals.deadline`. |
| 8 | `transactions.walletId` required. Entries with no wallet move to Cash. |
| 9 | `transactions.createdAt`. |
| 10 | Repair: any transaction still without a wallet moves to Cash. |
| 11 | Repair: old `createdAt` text normalized to ISO format. |
| 12 | `removed_monthly_limits` prevents deleted monthly limits from copying back. |
| 13 | `spending_limits` stores timelines and their category allocations. |
| 14 | `custom_choices.icon`. |
| 15 | `custom_choices.previousNames`. Repair: overlapping recurring spending limits, where the older one now ends the day before the next one starts. |
| 16 | `quick_adds` with three starter chips, `no_spend_days`, `earned_patches`, `payday`; `savings_goals.kind` and `brokenOn`; `savings_contributions.week`. Existing records do not change. |
| 17 | Adds `bills`, `bill_months` and `low_amounts`. Copies earned patches into a table that also accepts `within-budget-7`. |
| 18 | Adds `day_amounts`, empty. Earlier changes of bills and limits are not known, so nothing is filled in. |
| 19 | `savings_goals.plan` and `startedOn`. An ipon that already exists gets `grows`. |

To add a version: add one `if (version < N)` block at the end of `initializeDatabase`, inside `db.withTransactionAsync`, set `PRAGMA user_version = N`, raise the "newer version" guard, and add a check in `checks/upgrade-preservation.cjs`.

## Backup file (version 11)

```json
{
  "format": "bulsa-financial-backup",
  "version": 11,
  "createdAt": "2026-12-05T10:00:00.000Z",
  "tables": { "wallets": [], "transactions": [], "...": [] }
}
```

- `tables` holds every table above except settings. Allowed columns are listed in `backupColumns` (`src/lib/backup.ts`). Unknown keys fail.
- Versions 1 through 10 still import. Files from before version 9 start with empty bill, bill-month and low-amount tables. Files from before version 10 start without kept daily amounts. Files from before version 11 have only the ipon that grows by ₱50. Older versions may lack spending timelines, deleted-month settings, category icons, previous category names, or other newer records.
- Limits: 10 MB file, 50,000 financial rows.
- When the schema changes, update `backupColumns`, the parser, and `checks/backup.cjs`.
