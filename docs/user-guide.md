# Using Bulsa

Bulsa helps you record money by hand, plan spending and track savings. Everything stays on your phone. Bulsa does not connect to your bank and does not move real money.

- Amounts are in pesos (PHP). Type `1000.50`, without commas or a peso sign.
- Typed dates use MM-DD-YYYY. On Android, **Choose Date** opens a calendar.
- Most money changes show a review screen first. Nothing is saved until you confirm.

The app has four tabs: **Overview**, **Wallets**, **Budgets** and **Activity**. Settings opens from the profile button on Overview.

## Contents

- [Quick start](#quick-start)
- [Key ideas](#key-ideas)
- [Overview](#overview)
- [Wallets](#wallets)
- [Expenses and income](#expenses-and-income)
- [Transfers and corrections](#transfers-and-corrections)
- [Activity](#activity)
- [Budgets](#budgets)
- [Savings](#savings)
- [Settings](#settings)
- [Backup and restore](#backup-and-restore)
- [Reset selected data](#reset-selected-data)
- [Updating Bulsa](#updating-bulsa)
- [Tips](#tips)
- [FAQ](#faq)

## Quick start

1. On **Welcome to Bulsa**, tap **Set Up Wallets**.
2. Choose a wallet, such as Cash, and enter what is in it today. Tap **Save Starting Balance**.
3. To track another account, tap **Add Another Wallet**, or **Skip for Now**.
4. On **Overview**, tap **Add Expense**.
5. Enter **Amount (PHP)**, choose a **Category**, check the **Wallet:** button and the date.
6. Tap **Review Expense**, then **Confirm Expense**. The expense appears in **Activity**.

## Key ideas

- **Wallet:** a place you keep money, such as Cash or GCash. Bulsa tracks its recorded balance.
- **Cash:** the default wallet. It is always first and cannot be renamed or deleted. New entries start in Cash.
- **Starting balance:** what a wallet held before the entries you record. It is not income.
- **Total Budget:** the sum of all wallets that have **Include in Total Budget** on.
- **Spending limit:** a plan for how much to spend. It never adds or removes money.
- **Transfer:** money moved between your own wallets. It is not income or spending.
- **Adjustment:** a correction to a recorded balance. It is not income or spending.
- **Savings record:** progress toward your savings goal. It does not move wallet money.

Example: Cash 500 and GCash 1,000, both included, make Total Budget 1,500. Spend 100 from GCash: GCash is 900 and Total Budget is 1,400. Transfer 200 from GCash to Cash: GCash is 700, Cash is 700, and Total Budget stays 1,400.

## Overview

Overview shows:

- **Total Budget** across your included wallets.
- **Add Expense** and **Add Income**.
- An income and expense summary. Choose **Day**, **Week**, **Month** or **Year**, and use the arrows to change dates. **Back to Today** returns to the current period. Weeks run Monday to Sunday.
- Your active spending plan and savings goal.

The summary counts every expense and income in the dates shown, from all wallets, including excluded ones. Transfers, adjustments and savings are not counted.

## Wallets

Bulsa starts with GCash, GoTyme, MariBank, Maya and Cash.

**Add a wallet**

1. Open **Wallets** and tap **Add Wallet**.
2. Enter **Wallet Name** and **Starting Balance (PHP)**. Zero is allowed.
3. Choose whether **Include in Total Budget** is on, then tap **Add Wallet**.

**Set a starting balance**

1. In **Wallets**, tap a wallet showing **Set Balance**.
2. Enter the balance it had before the entries you will record.
3. Tap **Save Starting Balance**.

After setup, use **Adjust Balance** to correct it.

**Include or exclude a wallet**

Open the wallet and turn **Include in Total Budget** on or off. Only Total Budget changes. Records stay, and no transaction is created.

**Arrange wallets**

1. In **Wallets**, tap **Arrange**.
2. Drag a wallet's handle up or down, then lift your finger to save. Cash stays first.
3. Tap **Done**.

**Rename, hide or delete**

- **Rename Wallet:** change **Wallet Name** and tap **Save Name**. Balance and history stay.
- **Hide Wallet:** removes it from new entry choices. An included hidden wallet still counts in Total Budget. To bring it back, tap **Manage Hidden Wallets**, open it and tap **Restore Wallet**.
- **Delete Unused Wallet:** under **More Wallet Options**. Only a wallet with no history, not even a starting balance, can be deleted. Hide a used wallet instead.

**View one wallet's records**

Open the wallet and tap **View Wallet Activity**.

## Expenses and income

**Add an expense**

1. On **Overview**, tap **Add Expense**.
2. Enter **Amount (PHP)** and choose a **Category**.
3. Tap the **Wallet:** button to choose the wallet. Only wallets that can cover the amount are shown.
4. Check the date. Add a **Note** if you want.
5. Tap **Review Expense**, then **Confirm Expense**. **Keep Editing** goes back.

The wallet balance falls. Total Budget falls if the wallet is included.

**Add income**

1. On **Overview**, tap **Add Income**.
2. Enter **Amount (PHP)** and choose an **Income Source**.
3. Choose the receiving wallet and check the date.
4. Tap **Review Income**, then **Confirm Income**.

The wallet balance rises. A visible wallet without a starting balance can receive income: Bulsa starts it at ₱0.00, then adds the income.

**Categories and income sources**

- Tap a choice under **Category** or **Income Source**.
- To make your own, tap **Add Category** or **Add Income Source**, enter **Custom Name** and tap **Save Choice**.
- To change your own choices, tap **Manage Categories** or **Manage Income Sources**, then **Rename** or **Remove**. Tap **Done Managing** when finished.
- Old records keep the name they were saved with.
- **Everything Else** is reserved for category limits. Use another name.

**Edit an entry**

1. In **Activity**, tap an expense or income.
2. On **Record Details**, tap **Edit Transaction**.
3. Change the fields, including the wallet, and tap **Review Changes**.
4. Check the balances and tap **Save Changes**.

**Delete an entry**

1. Open the expense or income from **Activity**.
2. Tap **Delete Transaction**, check the balances, then tap **Confirm Delete**. **Keep Record** cancels.
3. To bring it back, tap **Undo** on the notice in Activity.

Undo lasts until you dismiss it or the app closes. Undo or dismiss one deletion before deleting another.

## Transfers and corrections

**Record a transfer**

1. In **Wallets**, tap **Transfer Money**.
2. Choose **Transfer From** and **Transfer To**.
3. Enter **Amount (PHP)** and check the date.
4. If your bank or e-wallet charged a fee, enter **Transfer / Cash-out fee**.
5. Tap **Review Transfer**. Check the amount, fee, total taken from the source, and balances before and after.
6. Tap **Confirm Transfer**.

Both wallets must be visible and have starting balances. The destination can be at ₱0. The source must have enough recorded money for the amount plus fee. The fee is saved as a separate **Transfer Fee** expense, so it counts in spending and category limits.

**Adjust one wallet's balance**

1. Open the wallet and tap **Adjust Balance**.
2. Enter **Actual Balance (PHP)** and a **Reason**.
3. Tap **Review Adjustment**, then **Confirm Adjustment**.

Activity shows a Balance Adjustment. If the balance already matches, nothing is recorded.

**Correct Total Budget**

1. In **Wallets**, tap **Adjust** on the Total Budget card.
2. Choose **Add Amount**, **Subtract Amount** or **Set Exact Balance**, and enter the amount.
3. Under **Wallet to Adjust**, choose the included wallet that takes the difference.
4. Enter a **Reason**, tap **Review Change**, then **Confirm Adjustment**.

Only the chosen wallet changes. Other wallets and spending limits stay the same.

## Activity

Activity lists every record, newest date first. Within a day, the most recently saved record is first. Each record shows the time it was saved. Older records show **Time not saved**.

- **Search Activity:** find records by their details.
- **Filters:** choose a month, **Record Type**, **Category or Source**, or a past **Payment Method** (shown only when useful). Tap **Apply Filters**. **Clear All Filters** resets them.
- **Spending by Category:** expenses for the chosen month, split by category. Transfers and adjustments are excluded.
- **Delete several entries:** tap **Select**, or touch and hold an expense or income. Choose records, tap **Delete Selected**, review, then confirm. This has no Undo.

## Budgets

**Set a monthly spending limit**

1. In **Budgets**, choose a month with the arrows, or tap the month name for a month grid. **Back to This Month** returns to now.
2. Tap **Set Monthly Limit** or **Edit Monthly Limit**.
3. Enter **Spending Limit (PHP)** and tap **Save Monthly Limit**.

Zero is a valid limit and differs from no limit. If the current month has no limit, Bulsa copies last month's limit. Category limits are not copied.

To show or hide the limit card on the expense form, use **Show monthly limit on expense form** on the limit screen. It applies to every month.

**Set category limits**

1. In **Budgets**, choose a month that has a limit.
2. Tap **Set Category Limits** or **Edit Category Limits**.
3. Under **Choose Category**, pick a category and enter **Category Limit (PHP)**.
4. Tap **Save Category Limit**. Repeat for other categories.

Use **Edit Allocation** to load a saved category and **Remove Allocation** to remove it. Category limits cannot add up to more than the monthly limit. Spending in categories without a limit goes to **Everything Else**.

**See past limits**

Tap **Monthly Limit History** in Budgets to see saved months.

**Spending plans for other dates**

1. In **Budgets**, tap **Start a Plan for Other Dates**.
2. Enter **Plan Name**, **Spending Limit (PHP)**, **Start Date** and **End Date**.
3. Tap **Review Spending Plan**, check it, then **Save Spending Plan**.

Both dates count. A plan can be one day or cross months, but plans cannot overlap. Use **Switch Plan** to move between **Monthly Plan** and saved plans. **Manage Plan** edits a plan or deletes it with **Delete Plan**. Category limits stay monthly. When a plan ends, Overview returns to the monthly plan.

## Savings

**Set a savings goal**

1. On **Overview** or **Budgets**, tap **Set Savings Goal**.
2. Enter **Goal Name** and **Savings Target (PHP)**. Add a **Target Date** if you want one.
3. Tap **Save Savings Goal**.

To change or remove it, open **View Savings**, tap **Manage Goal**, then **Edit Goal** or **Delete Goal**. Deleting a goal also deletes its savings records.

**Record savings**

1. Open **View Savings** and tap **Record Savings**.
2. Enter **Amount Saved (PHP)**, check the date and add a note if you want.
3. Tap **Save Savings Record**.

Progress rises. Wallet balances and Total Budget do not change. Saving more than the target is allowed.

**Fix a savings record**

In **Savings History**, tap **Edit Savings Record** or **Delete Savings Record**. Review the before and after, then confirm. Deleting a savings record has no Undo.

## Settings

Open Settings with the profile button on Overview.

- **Display Name (Optional):** shown in the greeting.
- **Appearance:** **Light**, **Dark** or **System**. Tap **Save Settings**.
- Text size follows your phone's setting.
- **Your Records:** links to **Manage Wallets**, **Reset Selected Data** and **Backup and Restore**.

## Backup and restore

Your records live only on this phone. Removing the app or clearing its data deletes them. Keep a backup.

**Save a backup**

1. Open **Settings**, then **Backup and Restore**.
2. Tap **Save Backup to Device** and pick a place, or **Share Backup** to send the file elsewhere.
3. Check that the file arrived.

**Restore a backup**

1. Tap **Choose Backup to Restore** and pick a Bulsa backup file.
2. Read **Review Replacement**. It compares current and incoming record counts.
3. Type `RESTORE` and tap **Replace Financial Records**. **Cancel Restore** keeps your records.

Restore replaces all financial records. It does not merge. Before replacing, Bulsa saves a safety copy of your current records on the phone. You can export it later from **Recovery Copy**. Finish or dismiss any pending Undo first.

**What a backup holds**

- Wallets, income, expenses, starting balances, adjustments and transfers.
- Monthly limits, category limits, custom spending plans and your custom categories and income sources.
- Savings goals, deadlines and savings records.
- Not included: display name, appearance and intro status.

The file is readable JSON and is not encrypted. Keep it private. Files up to 10 MB and 50,000 records are supported. Older backup files still restore, but they hold no custom spending plans or savings deadlines, so a restore removes those.

## Reset selected data

1. Open **Settings**, then **Reset Selected Data**.
2. Choose **One Wallet** or **All Wallets**.
3. Turn on what to remove: **Expenses**, **Income**, **Transfers**, **Balance Adjustments**. With all four on, **Reset Starting Balances** is also available.
4. Tap **Preview Selection** and check the counts and balance changes.
5. Tap **Continue to Confirmation**, type `RESET`, then tap **Delete Selected Records**.

This is permanent and has no Undo. Removing a transfer reverses both wallets. Wallet names, settings, limits, savings and custom choices stay. To fix one wrong balance, use **Adjust Balance** instead.

## Updating Bulsa

Install the new APK over the existing app and choose **Update**. Your records stay. Save a backup first. If Android says the update is not compatible, stop. Do not uninstall the old app, because that deletes your records.

## Tips

1. Set starting balances before recording entries.
2. Check the wallet and date before you confirm. A future date changes the balance now.
3. Fix a wrong entry by editing it. Use Adjust Balance only to match a real balance.
4. If Total Budget did not change, check whether the wallet is included.
5. Save a backup before changing phones or clearing app data.

## FAQ

**Why did Total Budget not change?** The wallet is excluded, or it was a transfer between included wallets. Savings and limits never change it.

**Why does a hidden wallet still count?** Hiding only removes it from choices. **Include in Total Budget** decides if it counts.

**Why does spending include excluded wallets?** Spending tracks every expense, whatever the wallet.

**Can I get back a deleted entry?** Yes, with **Undo**, until you dismiss it or close the app. Deleting several entries and Reset Selected Data have no Undo.

**Why can't I transfer?** Pick two different visible wallets with starting balances. The source needs enough money for the amount plus fee.

**Why do old records show an old category name?** Renaming a choice does not change past records.

**What does a zero limit mean?** You plan to spend nothing. It differs from having no limit.

**Does Bulsa send money or connect to my bank?** No. It only records what you enter.
