# Bulsa features

What Bulsa 1.2.5 does today, and its limits. For how to use each feature, see the [user guide](user-guide.md).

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
- Correct Total Budget with Add Amount, Subtract Amount or Set Exact Total Budget. Apply the change to one included wallet or enter a split across several. Review shows every selected wallet, and all portions save together.

## Activity

- All records, newest date first. Within a day, newest saved first. Edits and Undo keep the order.
- Saved time on each record. Older records show **Time not saved**.
- Search.
- Filters: month, record type, category or source, and past payment method when useful.
- Spending by Category for the chosen month (expenses only), with each category's share. Tap a category to list only its records; tap it again to undo.
- Each day shows how much was spent among the listed records.
- Select and delete several expenses or income at once, with a review. No Undo.

## Budgets

- The Budgets tab opens on one status card (what is left to spend, with one main button) and a short **Manage** list for category limits, plans, saved limits, savings and monthly history. The Spending Limits row opens on its own when saved limits exist.
- Returning to Budgets refreshes quietly. Figures and open rows stay until new figures arrive. A failed refresh hides them behind an error.
- Setting a spending limit is a four-step flow: Amount, Timeline (Daily, Weekly, Monthly or Custom Dates), optional Category Limits, then Review. Editing opens on Review. **New Plan for Custom Dates** starts with Custom Dates picked. It is in the Spending Plans row, or in the Spending Limits row before any custom plan exists.
- Daily, weekly, and monthly limits repeat on calendar boundaries. Weeks run Monday through Sunday.
- Custom date ranges include both dates. Only one custom limit can apply to a date. A recurring limit resumes when the custom range ends.
- Optional category limits can be set with the spending limit. Their total must fit within the overall limit. Bulsa checks this on the Category Limits step, when you add a category limit or leave the step, and again if you lower the overall limit. The message clears once you correct the amount. Save uses the category limits shown on Review.
- Budgets and Overview show the applicable limit and recorded spending. The optional expense preview follows the expense date and accounts for edits.
- Saved limits can be reviewed, edited, or deleted. Existing monthly limits and custom plans remain accessible.

## Savings

- Multiple goals, each with a name, target amount, and optional deadline.
- Separate progress and contribution history for each goal.
- Contributions have an amount, date, and optional note. They can be edited or deleted individually.
- Edit a goal to update its name, target, or deadline. Deleting a goal also deletes its contributions, after confirmation.
- Savings tracking is separate from wallet balances and spending.
- Each goal card has an **Edit** button. The trash button at the top right deletes the selected goal after a confirmation dialog.

## Settings

- Optional display name for the greeting.
- Light, Dark or System appearance.
- Text size follows the phone.
- Links to wallets, Reset Selected Data, and Backup and Restore.
- Sound profiles include Minimal for outcomes, Balanced for outcomes and controls, and Immersive for those cues plus typing. New installs start on Balanced. A Sound style choice offers Refined (default) or Classic, the original tones. Sounds and Vibration have separate switches. Scroll gestures stay quiet. Sounds mix with music, respect the iPhone silent switch, and follow the Android ringer in the installed app. Expo Go follows media volume because it does not include the Android ringer module.
- App Lock: the phone's fingerprint, face or PIN at start and after 30 seconds away. Off by default. Not in backups. While on, the recent-apps preview is blank and screenshots are blocked.
- Send Feedback: opens a new public GitHub issue in the browser with the app version filled in.
- Privacy Policy: the full policy, readable offline. [PRIVACY.md](../PRIVACY.md) has the same text for Google Play.
- Credits and Licenses: the open-source packages in the app bundle, the Material Symbols font and the original sounds, with full licence texts.

## Backup and restore

- Save a JSON backup to a chosen folder, or share it. Transfers with a fee back up and restore like any other record.
- Backup format version 7 includes spending timelines, deleted-month settings, category icons and previous category names. Versions 1 through 6 still restore.
- Restore checks the file, shows a replacement review and needs typed `RESTORE`.
- Saves a safety copy of current records before replacing. Recovery copies can be exported later.
- After a restore, the newest 3 safety copies stay and older ones are deleted.
- All-or-nothing replace. Display settings are not included.
- Backup reminder on Overview: from 10 records, when the last saved backup is 30 days old or missing.
- Limits: 10 MB and 50,000 financial rows.

## Reset selected data

- Remove expenses, income, transfers and adjustments for one wallet or all wallets.
- Reset starting balances when all four kinds are selected.
- Preview counts and balance effects, then **Delete Selected Records** or **Keep Records**. No Undo.

## Display

- Peso amounts with two decimals. Typed amounts may have thousands commas.
- Typed dates use MM-DD-YYYY. Summary ranges use month names.
- Accessible labels, selected states and 48-unit touch targets.

## Limitations

- Android only. The web preview is for development and has no backup or restore.
- Pesos only.
- Manual entry only. No bank connection, sync or cloud backup.
- Records live only on the phone. Uninstalling or clearing app data deletes them unless you have a backup.
- Undo covers single deletions only, and ends when the app closes.
