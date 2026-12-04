# Bulsa features

## Overview

- Total Budget and one shared Income/Expenses summary for Day, Week, Month and Year, starting with Today.
- Date arrows, written date ranges and an inline spending-category breakdown.
- Wallet management links. Balance corrections are grouped under Wallets.
- Direct Add Expense/Add Income, active spending-plan access and savings preview.
- Profile control opening Settings.

## Wallets

- GCash, GoTyme, MariBank, Maya and Cash defaults.
- Add Wallet at the top of Wallets, custom wallets and starting balances.
- Include in Total Budget switches.
- Rename, hide and restore wallets.
- Wallet-specific Activity.
- Delete an unused wallet with no financial history.
- Optional General assignment; nonzero unassigned balance shown compactly, with About Your Balances explanation.

## Expenses and income

- Amount, category or income source, wallet and date.
- New-expense review and Confirm Expense/Keep Editing before saving.
- Income review and Confirm Income/Keep Editing before saving. An unconfigured visible wallet can receive income; Bulsa creates a zero opening balance before saving it.
- Database upgrades safely repair duplicate `createdAt` columns, assign unlinked transactions to Cash and normalize legacy saved-time formats while preserving existing records.
- Android calendar entry alongside typed dates.
- Wallet: General wording explains entries without a specific wallet.
- Optional note. Historical payment-method values remain saved.
- Preset choices and custom choices with add, rename and remove controls.
- Edit records and reassign their wallet.
- Delete expenses or income and restore using Undo while available.

## Transfers and corrections

- Record transfers between two visible wallets with starting balances.
- Add an optional Transfer / Cash-out fee below the amount. The source wallet pays the fee as a **Transfer Fee** expense, which counts toward monthly spending and category budgets.
- Review transfer amount, fee, total source debit, wallet balances and Total Budget in aligned before/after columns before confirming.
- Transfer and fee appear as separate Activity entries with the same saved time.
- Adjust a wallet's recorded balance with a reason.
- Add Amount, Subtract Amount or Set Exact Balance when correcting Total Budget, with reviewed effects on one included wallet.

## Activity

- History grouped by date, newest dates first.
- Expense, income, transfer, starting-balance and adjustment details.
- Transfer fees appear as expenses in Activity and spending totals.
- Search saved record details.
- Month, record-type, category/source and payment-method filters.
- Wallet-specific views; income/expense summaries are on Overview.
- Touch-and-hold selection and selecting several income or expense records.
- Selected filter states for accessibility and 48-unit month-arrow targets.
- Payment filters appear only when useful historical values exist.
- Selective removal of financial records with a review and confirmation.

## Budgets and limits

- Month-specific spending limits and remaining allowance.
- Zero as a valid limit, separate from an unset limit.
- Current-month copying from the immediately previous month when needed.
- Monthly Limit History with editing links.
- Category allocations and automatic Everything Else.
- Spending progress, Near Limit and Over Limit states.
- Named custom spending plans with inclusive dates, overlap protection, review, editing, switching and confirmed deletion.
- Active-plan Overview link, saved upcoming/ended plans and monthly fallback after expiry.

## Savings

- One main savings goal with name, target and optional deadline editing.
- Record Savings with amount, date and optional note.
- Savings History, progress and above-target amounts.
- Edit or delete individual contributions with a review before confirming.
- Savings tracking separate from wallet balances and spending.

## Settings and first use

- Optional local display name.
- Light, Dark and System appearance.
- Device text-size support.
- Wallet-first introduction and setup links.
- On-device records and preferences.

## Backup and Restore

- Settings link for exporting and choosing a local JSON financial backup.
- Version 2 financial backup includes wallets, monthly/custom plans, savings/deadlines and custom choices; legacy version 1 import remains supported.
- File validation, replacement preview, a local safety copy and typed RESTORE confirmation.
- Current-record and pending-Undo checks before replacement.
- All-or-nothing financial replacement.
- Display preferences remain separate.

## Display

- Peso amounts with two decimal places.
- Typed dates use MM-DD-YYYY; Overview summary ranges use written month names.
- Warm shared button states in Light/Dark, including selected and destructive controls.

## Wallet Navigation

- Four bottom tabs: Overview, Wallets, Budgets and Activity.
- Add Wallet and Transfer Money Between Wallets are available at the top of Wallets.
- Activity uses saved order within each day; edits and Undo preserve that order.
