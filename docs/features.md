# Bulsa features

What Bulsa 3.2.0 does, and its limits. The APK is on [GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.2.0). See the [release notes](../RELEASE_NOTES.md) for what each version added. For how to use each feature, see the [user guide](user-guide.md).

## Overview

- Total Budget pocket across included wallets. A tap on it hides or shows the total and the wallet balances, also after a restart.
- After a saved expense or income, its bill moves out of or into the pocket and the total counts to its new value. Bulsa stays on the screen the entry was started from.
- Add Expense and Add Income buttons.
- **Quick add:** up to 6 chips, each with a name, category and price. A tap saves the expense at once to the last used expense wallet, with Undo for 5 seconds (longer when the phone asks for it). The three starter chips ask for a price first. A double tap saves once. The message says when a limit is passed. A small note can show a fact about that chip this week. A new category can be made in the quick add's own form. Hold a chip to save it once with another price. After the same expense three times in 60 days, Bulsa offers a quick add for it.
- **Home screen widget** (Android): the quick adds, saved with one tap without opening Bulsa, with Undo. With App Lock on, a tap opens Bulsa and asks first. No balances.
- Bill reminder: one line, only while a bill is late or due within 3 days. Settings can hide it.
- A card for the active spending limit, with a bar and the share used.
- **Expenses and income** of a day, week, month or year, with arrows to other dates.
- **Your thread:** the last 7 days, the days recorded, and **Spent nothing today**. Settings can hide it.
- Backup reminder when a backup is due.
- A card about the new version, once after an update. **What's New** in Settings opens the list again.
- Settings icon button at the top right.

## Your thread

- A month of days. A day with an expense, income, transfer or savings record is sewn. Balance corrections do not count. A day marked as nothing spent gets a star. A past day without records is loose.
- Tap **Spent nothing today** for today, or mark a loose day the same way, or add what was missed on that date.
- A finished day with expenses within its daily budget gets a star. It keeps that star when a bill or limit changes later. One missed day in seven does not break the streak.

## Until sahod

- Weekly, every two weeks, 15th and end of the month, monthly, or one date.
- The amount per day is the smaller of two shares: what is left of the spending limit in use over the days it still covers, and Total Budget over the days until payday.
- What-if amounts for today. On payday, **Sahod today** offers Add Income.
- **Petsa de peligro:** below the chosen amount per day, the Until sahod tile in Budgets turns red when warnings are on.

## Month wrap

- A receipt of a finished month: top category, cheapest week, days sewn and more. Months without records are skipped.
- Amounts start hidden. **Share Picture** shares exactly what is on the screen, and Bulsa deletes its own copy afterwards.

## Patches and fabrics

- 8 patches: 7 days within budget, 7-day streak, ₱10,000 saved, Alkansya full, Month under the limit, and three for the season: Parol, Saranggola and Tag-ulan. The earlier patch 3 days at ₱0 stays for people who earned it.
- **Patches and fabrics** in Budgets says how to earn the first patch, and opens the fabrics from the start.
- A new patch waits until it is tapped to be sewn on. A sewn patch stays, even if a record is removed later.
- Pocket fabrics: the theme's own leather, blue denim or shell, Canvas, Black denim, and Banig after 5 sewn patches. Each theme keeps its own choice.

## Bills and warnings

- Open Bills in Budgets. Monthly due dates use the last day of shorter months when needed. Move or skip one occurrence, link a recorded expense or review a new payment. Only a confirmed expense changes balances.
- Reminders appear inside Bulsa, starting three days before the due date. **Phone reminders** in Bills adds notifications: about 9 AM, the day before and on the day, for unpaid bills with their reminder on. Off by default, without amounts, and without names while App Lock is on. Android may show them a little later.
- In Budgets, opt into early warnings at 80% and 90%, including category limits if desired. Each threshold shows once per limit period.
- In a configured wallet, set a low amount for an in-app warning when an expense brings the balance below it.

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

- An amount can be a sum, such as 45+30.50. The + button is in the amount field.
- Amount, category or income source, wallet, date and optional note.
- Review screen before saving a new expense or income. An expense the wallet cannot cover is refused before Review.
- Bulsa remembers the last wallet used for expenses and for income.
- Expense wallet list shows only wallets that can cover the amount.
- Income can go into a wallet with no starting balance. Bulsa starts it at ₱0.00.
- Preset and custom categories and income sources, with rename and remove. A custom one can have an emoji from the phone's keyboard, drawn in Bulsa's color.
- A renamed category keeps its limit, and spending saved under the old name still counts toward it.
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

- **List** shows every record. **Calendar** groups them by day. Individual wallet activity stays in List.
- **Summary** shows income, expenses and spending by category for one Day, Week, Month or Year, starting with This Month. Tapping a category lists its records of those dates.
- Summary also opens Compare months, Your thread and Month wrap. **Compare months** shows income, spending and category changes over matching days of two months.
- Duplicate an expense or income to open an editable copy dated today. Review and confirm to save it.

- All records, newest date first. Within a day, newest saved first. Edits and Undo keep the order.
- Saved time on each record. Older records show **Time not saved**.
- Search.
- Filters: month, record type, category or source, and past payment method when useful.
- In the activity of one wallet: Spending by Category for the chosen month (expenses only), with each category's share. Tap a category to list only its records; tap it again to undo.
- Each day shows how much was spent among the listed records.
- Select mode deletes one or more expenses or income, with a review. No Undo.

## Budgets

- With an active spending limit, Budgets opens on its status card: what is left to spend, a bar and the share used. Without one, the month line comes first.
- Tiles for Bills, Alkansya, Until sahod and Category limits, also before they are set up.
- **Spending limits** holds the month line, New limit, Saved limits, Early warnings and monthly history when available. **Spending plans** shows there only when named plans from earlier versions exist.
- Returning to Budgets refreshes quietly. If a refresh fails, the figures stay and an error line offers **Try Again**.
- **New limit** is one form: amount, Daily, Weekly, Monthly or Custom, and optional category limits. Review comes before saving. Editing a saved limit opens on Review.
- Daily, weekly and monthly limits repeat on calendar boundaries. Weeks run Monday through Sunday.
- Custom date ranges include both dates. Only one custom limit can apply to a date. A recurring limit resumes when the custom range ends.
- A new recurring limit that starts the same day as the current one replaces it. Bulsa asks first.
- Category limits must fit within the overall limit. Bulsa checks this when you add one and again at Review. Save uses the category limits shown on Review.
- A month can also have its own monthly limit with its own category limits. It carries into later months, including after months when Bulsa was not opened, unless you delete it.
- Removing a monthly category limit acts at once and shows Undo.
- Budgets and Overview show the applicable limit and recorded spending. The optional expense preview follows the expense date and accounts for edits.

## Savings

- Each goal is a bamboo alkansya. Coins for set amounts save at once, with Undo for 5 seconds. **Record Savings** takes any amount, date and note.
- A full alkansya can be broken open. It moves to the opened goals and can be opened again.
- **52-week ipon:** choose how to save when you start. One runs at a time, and the choice stays until it ends.
  - It cannot be filled in afterwards or ahead. A save counts on the day it is made, a week with a set amount opens on its Monday, and a paid week keeps at least its amount. An ipon from an earlier version has no start day, so its weeks stay open. Bulsa is offline and asks no server for the time, so a changed phone date is only noticed when newer records exist.
  - **Any amount:** save what you can, any day. One save keeps the week, Monday to Sunday. A missed week restarts only the streak. It ends after 52 weeks and has no target.
  - **Same each week** or **Grows each week:** choose the amount and see the last week and the total first. A late week waits.
- Multiple goals, each with a name, target amount, and optional deadline.
- Separate progress and contribution history for each goal.
- Contributions have an amount, date, and optional note. They can be edited or deleted individually.
- Edit a goal to update its name, target, or deadline. Deleting a goal also deletes its contributions, after confirmation.
- Savings tracking is separate from wallet balances and spending.
- Each goal card has an **Edit** button. The trash button at the top right deletes the selected goal after a confirmation dialog.

## Settings

- **Show on Overview** controls the bill reminder and Your thread. Both start on.
- After first launch, hold the Android app icon for Add Expense and Add Income. The shortcuts show no amounts and respect App Lock.

- Optional display name for the greeting.
- Theme: Leather, Denim or Capiz, each in Light, Dark or System. Total Budget sits in a pocket or on a card with a bar of the wallets.
- Shortcuts to pocket fabrics and patches, the quick add editor and the payday setup.
- Size: Auto fits everything to the width of the phone; Compact and Comfortable are fixed. Text size also follows the phone.
- Links to Reset Selected Data, and Backup and Restore.
- Sound profiles include Minimal for outcomes, Balanced for outcomes and controls, and Immersive for those cues plus typing. New installs start on Balanced. A Sound style choice offers Refined (default) or Classic, the original tones. Sounds and Vibration have separate switches. Scroll gestures stay quiet. Sounds mix with music, respect the iPhone silent switch, and follow the Android ringer in the installed app. Expo Go follows media volume because it does not include the Android ringer module.
- App Lock: the phone's fingerprint, face or PIN at start and after 30 seconds away. Off by default. Not in backups. While on, the recent-apps preview is blank and screenshots are blocked.
- Send Feedback: opens a new public GitHub issue in the browser with the app version filled in.
- Privacy Policy: the full policy, readable offline. [PRIVACY.md](../PRIVACY.md) has the same text.
- Credits and Licenses: the open-source packages in the app bundle, the Android libraries, the Material Symbols and Noto Emoji fonts, and the original sounds, with full licence texts.

## Backup and restore

- Save a JSON backup to a chosen folder, or share it. Transfers with a fee back up and restore like any other record.
- Backups use format version 11. They include bills, monthly payment links and exceptions, low wallet amounts, the daily amounts that finished days keep, quick add chips, no-spend days, earned patches, the payday schedule, the ipon's plan and weeks, and opened goals. Versions 1 through 10 still restore.
- Restore checks the file, shows a replacement review and needs typed `RESTORE`.
- Saves a safety copy of current records before replacing. Recovery copies can be exported later.
- After a restore, the newest 3 safety copies stay and older ones are deleted.
- All-or-nothing replace. Display settings are not included.
- Backup reminder on Overview: from 10 records, when the last saved backup is 30 days old or missing.
- Limits: 10 MB and 50,000 financial rows.
- **Export to Spreadsheet** saves all records as a CSV file for Excel or Google Sheets. It cannot be restored.

## Reset selected data

- Remove expenses, income, transfers and adjustments for one wallet or all wallets.
- Reset starting balances when all four kinds are selected.
- Preview counts and balance effects, then **Delete Selected Records** or **Keep Records**. No Undo.

## Display

- Peso amounts with two decimals. Typed amounts may have thousands commas.
- Typed dates use MM-DD-YYYY. Summary ranges use month names.
- Accessible labels and selected states. The target size is 48 units. Date grids have narrower cells on small screens.
- Layouts adapt to small phones and large text.
- Short motion when a value changes. Reduce Motion turns it off.
- If a screen fails to draw, Bulsa shows **Something Went Wrong** with **Try Again**. Saved records are not affected.

## Limitations

- Android only. The web preview is for development and has no backup or restore.
- Pesos only.
- Manual entry only. No bank connection, sync or cloud backup.
- Records live only on the phone. Uninstalling or clearing app data deletes them unless you have a backup.
- Undo covers a quick add, an alkansya coin and an ipon week for 5 seconds. It also covers an expense or income deleted from its details, until the app closes, and a removed monthly category limit, until you leave that screen.
