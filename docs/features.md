# Bulsa features

What Bulsa 1.2.4 does today, and its limits. For how to use each feature, see the [user guide](user-guide.md).

## Overview

- Total Budget across included wallets.
- Add Expense and Add Income buttons.
- Income and expense summary by Day, Week, Month or Year, starting with Today. Date arrows and written date ranges.
- Active spending plan and savings goal previews.
- Profile button opens Settings.

## Wallets

- Default wallets: Cash, GCash, GoTyme, MariBank and Maya.
- Cash is the default wallet. It is always first and cannot be renamed or deleted.
- Add custom wallets with a starting balance. Zero is allowed.
- Include in Total Budget switch per wallet.
- Arrange wallet order by drag.
- Rename, hide and restore wallets.
- Delete a wallet that has no history.
- Per-wallet Activity view.
- About Your Balances explanation.

## Expenses and income

- Amount, category or income source, wallet, date and optional note.
- Review screen before saving a new expense or income.
- Expense wallet list shows only wallets that can cover the amount.
- Income can go into a wallet with no starting balance. Bulsa starts it at ₱0.00.
- Preset and custom categories and income sources, with rename and remove.
- Edit any expense or income, including its wallet, with a before/after review.
- Delete with Undo, until dismissed or the app closes.
- Android calendar date picker, or typed MM-DD-YYYY dates.

## Transfers and corrections

- Transfer between two visible wallets with starting balances.
- Optional transfer or cash-out fee. It is saved as a **Transfer Fee** expense and counts in spending and category limits.
- Transfer review shows amount, fee, total debit, wallet balances and Total Budget before and after.
- Adjust one wallet's balance with a reason.
- Correct Total Budget with Add Amount, Subtract Amount or Set Exact Balance, applied to one chosen wallet.

## Activity

- All records, newest date first. Within a day, newest saved first. Edits and Undo keep the order.
- Saved time on each record. Older records show **Time not saved**.
- Search.
- Filters: month, record type, category or source, and past payment method when useful.
- Spending by Category for the chosen month (expenses only).
- Select and delete several expenses or income at once, with a review. No Undo.

## Budgets

- Monthly spending limit per month. Zero is valid and differs from no limit.
- The current month copies last month's limit when it has none.
- Category limits per month. Unallocated spending goes to **Everything Else**. Allocations cannot exceed the monthly limit.
- Progress with Near Limit and Over Limit states.
- Monthly Limit History.
- Option to show or hide the limit card on the expense form.
- Named spending plans for custom dates: inclusive dates, no overlap, review, edit, switch and delete. Monthly plan returns when a plan ends.

## Savings

- One savings goal with name, target and optional target date.
- Record, edit and delete savings contributions, with a review.
- Progress, amount above target, and target-date status.
- Delete the goal, with its records.
- Savings never change wallet balances or Total Budget.

## Settings

- Optional display name for the greeting.
- Light, Dark or System appearance.
- Text size follows the phone.
- Links to wallets, Reset Selected Data, and Backup and Restore.

## Backup and restore

- Save a JSON backup to a chosen folder, or share it.
- Backup format version 3. Versions 1 and 2 still restore.
- Restore checks the file, shows a replacement review and needs typed `RESTORE`.
- Saves a safety copy of current records before replacing. Recovery copies can be exported later.
- All-or-nothing replace. Display settings are not included.
- Limits: 10 MB and 50,000 financial rows.

## Reset selected data

- Remove expenses, income, transfers and adjustments for one wallet or all wallets.
- Reset starting balances when all four kinds are selected.
- Preview counts and balance effects, then typed `RESET` to confirm. No Undo.

## Display

- Peso amounts with two decimals.
- Typed dates use MM-DD-YYYY. Summary ranges use month names.
- Accessible labels, selected states and 48-unit touch targets.

## Limitations

- Android only. The web preview is for development and has no backup or restore.
- Pesos only.
- Manual entry only. No bank connection, sync or cloud backup.
- Records live only on the phone. Uninstalling or clearing app data deletes them unless you have a backup.
- One savings goal at a time.
- Category limits are monthly, not per custom plan.
- Undo covers single deletions only, and ends when the app closes.
