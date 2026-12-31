# Bulsa Release Notes

## 3.2.1 — Android Build 30

Not published yet.

- **Fixed: Size.** After a change to Comfortable, the tab bar and Save Settings could end below the screen, and the tiles in Budgets stayed at half width, until Bulsa was opened again. Records were never affected.
- **Fixed: the tab bar on some screen widths.** On some phones, such as 720 pixels wide in Compact, Activity dropped to a second row, and Quick add lost a column.
- **Fixed: Settings opened from What's New.** Saving on the older Settings page could put back the size, theme or App Lock from before.
- **Fixed: foldable phones and two apps side by side.** Bulsa now follows a window that changes while it is open.
- **Expenses and income on Overview**, by day, week, month or year. Expenses are on the left and income on the right, also in Activity's Summary and in Compare months.
- Your records are the same as before.

## 3.2.0 — Android Build 29

Released January 1, 2027. It holds everything of 3.1.1 (build 27) and of the first test build of 3.2.0 (build 28), which were never published.

### Android Release

- APK: `Bulsa-3.2.0.apk`, package `com.marvinmanasan.bulsa`, version 3.2.0, Android build 29; 61,103,092 bytes.
- SHA-256: `98B1CD7C18080695EE6E88201CE37B7C476A34EA2D5201C3B1D832C7214E776C`.
- Built on GitHub from source commit `ec6cf2b286682f7283d92875af11c957f40ea77a`, [run 52994931113](https://github.com/marvinmanasan/BudgetTracker/actions/runs/52994931113).
- Signed with the same key as the earlier published APKs.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.2.0). The tag `v3.2.0` is on the build commit.

### What Is New

Save a backup before updating.

- **Fits your phone:** Bulsa sizes itself to the width of the screen, so small and large phones show the same layout. Settings has **Size**: Auto, Compact or Comfortable.
- **Quick add on the home screen:** a widget saves an expense with one tap, with Undo on the widget. With App Lock on, the tap opens Bulsa and asks first. It never shows a balance.
- **Another price, just once:** hold a quick add. Its usual price stays.
- **Sums in the amount:** type 45, tap +, type 30.
- **Spent today** stands under Total Budget. After the same expense three times, Bulsa offers a quick add for it.
- **Phone reminders for bills**, off until you turn them on in Bills: about 9 AM, the day before and on the day, without amounts.
- **Export to a spreadsheet** in Backup and Restore, as a CSV file.
- Less scrolling: Search, Filters and Select share a row in Activity, the tiles in Budgets are half as tall, wallets without a balance share one row, and a month without a limit takes one line.
- Two new Android permissions: notifications (asked only when you turn on phone reminders) and restoring those reminders after a restart. A third lets the widget finish saving.
- **Capiz**, a third theme: pale shell and deep sea green, light and dark. Your theme stays as it is until you choose another.
- **Pocket or card:** keep Total Budget in a pocket, or on a card that shows how much each wallet holds.
- A softer layout in every theme: rounder cards, one light shadow, a floating tab bar, and pop-ups that come up from below.
- Bigger bills in the pocket, with a peso sign.
- The spending limit card is smaller, with its link beside the amount.
- Make a new category while you add or change a quick add.
- Switching between List, Summary and Calendar in Activity is smoother, and Calendar also says the income of the chosen day.
- With large text, a review always shows the full amount with its cents, headings are no longer cut off at the bottom, and Calendar shows − and + under a day in place of tiny figures.
- Buttons no longer lose their last word on some phones.
- Your records are the same as before.

## 3.1.0 — Android Build 26

Released December 31, 2026.

### Android Release

- APK: `Bulsa-3.1.0.apk`, package `com.marvinmanasan.bulsa`, version 3.1.0, Android build 26; 60,959,283 bytes.
- SHA-256: `298F79ECADC0795427679AA947AF27AACDBB9F00AEAE2DBF12E6F0970BBBD19E`.
- Built on GitHub from source commit `423bfb6e5ae69836c7713778fa7b9d3f3e467195`, [run 52812792003](https://github.com/marvinmanasan/BudgetTracker/actions/runs/52812792003).
- Signed with the same key as the earlier published APKs.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.1.0). The tag `v3.1.0` is on the build commit.

### What Is New

Save a backup before updating. This version upgrades the database to version 19. Earlier apps cannot open the upgraded database or restore a version 11 backup.

- Plan monthly bills in Budgets. Record a payment or link an existing expense to avoid counting it twice.
- Choose early warnings at 80% and 90% of a limit and a low amount for each wallet. Warnings appear inside Bulsa.
- Switch Activity between List, Summary and Calendar. Summary shows income, spending and categories by day, week, month or year, and opens Compare months, your thread and month wrap. Duplicate an expense or income and review it before saving.
- Hold the Android app icon after the first launch to start an expense or income.
- Overview is shorter: Total Budget, Add Expense and Add Income, Quick add, your limit and your thread. A bill shows there only when it is late or due within 3 days. You can turn off the bill reminder and the thread in Settings.
- Budgets shows Bills, Alkansya, Until sahod and Category limits as tiles, and Patches and fabrics before your first patch too. Settings also opens pocket fabrics.
- Tapping the pocket hides Total Budget and wallet balances only. Other amounts stay visible.
- Earn the new “7 days within budget” patch. One missed day in seven no longer breaks a streak.
- Start a 52-week ipon your way: any amount with a weekly streak, the same amount each week, or an amount that grows. An ipon you already started stays as it is.
- The phone's Back, Home and Recents buttons stay visible on the light look.
- Finished days keep their star when you change a bill or limit later.
- The pocket note has more room for large text. Loading uses the saved appearance.

## 3.0.0 — Android Build 25

Released December 30, 2026.

### Android Release

- APK: `Bulsa-3.0.0.apk`, package `com.marvinmanasan.bulsa`, version 3.0.0, Android build 25; 60,770,586 bytes.
- SHA-256: `F585547DAECEA03EF380CCB6E0B72BC6E57174D9080A9DCAAE50307643BAE6FA`.
- Built on GitHub from source commit `a6387ff8f4ffb19a6d6a550427de70e1648b5d6d`, [run 51780053554](https://github.com/marvinmanasan/BudgetTracker/actions/runs/51780053554).
- Signed with the same key as the earlier published APKs.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.0.0). The tag `v3.0.0` is on the build commit.
- The developer opened build 25 on their own phone. Test build 24 has the same features and was checked on an Android 16 emulator: 5 of 5 cold starts, an update from 2.2.0 with records and total kept, saving an expense, quick add with Undo, and Share Picture. Not recorded: App Lock turned on, and saving or restoring a backup in this APK.

**Save a backup before you update.** This version adds new kinds of records. Older versions cannot open them afterwards, and cannot restore a backup made with 3.0.0. Your records themselves do not change.

### A new look

- **Two themes, light and dark:** Stitched leather (the default) and Denim pocket. Choose in Settings.
- **Total Budget is a pocket.** After you save an expense or income, its bill leaves or enters the pocket.
- **Hide your money.** Tap the pocket to hide every amount on Overview and Wallets. It stays hidden until you tap again.

### Every day

- **Quick add.** One tap saves an everyday expense, such as a jeep ride. Undo stays for 5 seconds. You choose the chips.
- **Your thread.** Each day with a record gets a stitch. You can mark a no-spend day, and add what you missed on a loose day.
- **Until sahod.** Set your payday and see how much you can spend each day.

### Savings and rewards

- **Alkansya.** Drop coins into a savings goal and break it open when it is full.
- **52-week ipon.** Save ₱50 in week 1 and ₱50 more each week.
- **Month wrap.** A receipt of last month that you can share as a picture. Amounts are hidden until you show them.
- **Patches and pocket fabrics.** Earn patches to sew on, and pick the fabric of your pocket.

### Speed

- New totals show as soon as a record is saved, without a full re-read.
- Screens open and close faster.

### Settings

- **What's New** lists everything above, and opens each feature.
- The **Privacy Policy** and **Credits** cover the new features.

## 2.2.0 — Android Build 23

Released December 25, 2026.

### Android Release

- APK: `Bulsa-2.2.0.apk`, package `com.marvinmanasan.bulsa`, version 2.2.0, Android build 23; 56,673,630 bytes.
- SHA-256: `932511278ACFA3FE790E9BAFF91C5CEB9A88C7476EDEFF6A1A089C0C75C10ADD`.
- Built on GitHub from source commit `7183f3ea7a1913f0d2c5692ac502161d13eda260`, [run 51770170030](https://github.com/marvinmanasan/BudgetTracker/actions/runs/51770170030). It is the `release/2.2.0` app plus two fixes: the APK build finishes, and the installed app no longer closes when it opens.
- Signed with the same key as the earlier published APKs.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.2.0). The tag `v2.2.0` is on the build commit.
- Checked on an Android 16 emulator: 5 of 5 cold starts, an update from 2.1.4 with records and total kept, a custom emoji category, saving an expense, and the first setup screen. Not checked: a real phone, App Lock turned on, and saving or restoring a backup in this APK.

If you update from 2.1.1, you also get the sounds, vibration and Credits screen listed under 2.1.2 to 2.1.5 below.

**Save a backup before you update.** This version changes how records are stored. Older versions cannot open them afterwards, and cannot restore a backup made with 2.2.0.

### New

- **App Lock.** Bulsa can ask for your fingerprint, face or phone PIN when it opens and after 30 seconds away. While it is on, the recent-apps preview is blank and screenshots are blocked.
- **Emojis for your categories.** Pick any emoji from your keyboard for a custom category or income source.
- **Backup reminder.** Overview suggests a backup when your last one is 30 days old or missing.
- **Commas in amounts.** You can type `1,000.50`.
- **Clearer main screens.** Limits show the share used, and each day in Activity shows what was spent. Tap a category in Activity's Spending card to list only its records.
- **Send Feedback and Privacy Policy** in Settings.

### Limits and categories

- **Renaming a category keeps its limit.** Spending saved under the old name still counts toward it.
- **The monthly limit carries over** after months when Bulsa was not opened.
- **Bulsa asks before a new limit replaces your current one.** Removing a monthly category limit now shows Undo.
- **Category names are trimmed**, so spaces before or after a name are not saved.

### Backups and privacy

- **Your data stays on the phone.** Android's automatic cloud backup is now off for Bulsa. Save a backup file before you change phones.
- **Backups replace old files cleanly.** Saving over an older, longer backup no longer leaves a broken file, and Bulsa checks each saved backup.
- **Backups no longer fail after the phone's date moves back.** Recurring spending limits can no longer overlap, and overlaps already saved are repaired on update.
- **Restore review shows spending limits** in its record counts.
- **Bulsa keeps the newest 3 safety copies** after a restore and deletes older ones.

### Fixes and speed

- **Faster saves, restores and Activity search.**
- **Not enough money** in a wallet is shown before the expense review opens.
- **Very large amounts** no longer crash the app while you type.
- **Large text** no longer splits words in Activity.
- **A screen that fails to draw** shows Try Again instead of closing the app.
- **Smaller APK.** It contains code for phones only. Unused storage and overlay permissions are removed.

## 2.1.5 — Android Build 22

Source version only. No published APK.

- **Refined sounds.** Short, quiet ticks replace the earlier tones. Settings has a **Sound style** choice: Refined or Classic.

## 2.1.4 — Android Build 21

Test build, December 18, 2026. Not published on GitHub.

- **Interaction sounds and vibration.** Choose Minimal, Balanced or Immersive in Settings, with separate Sounds and Vibration switches.
- Focus border on the amount field, and an animated savings progress bar.

## 2.1.3 — Android Build 20

Test build, December 16, 2026. Not published on GitHub.

- Sounds follow the phone's ringer: Vibrate and Silent stay quiet.
- The Credits screen lists the Android libraries in the app and their licences.

## 2.1.2 — Android Build 19

Test build, December 15, 2026. Not published on GitHub.

- Sound and vibration when you save, and a Credits and Licenses screen.
- Fewer screen redraws at startup.

## 2.1.1 — Android Build 18

Released December 13, 2026. This update makes Bulsa feel instant and fixes how you move around the app.

### Android Release

- APK: `Bulsa-2.1.1.apk`, package `com.marvinmanasan.bulsa`, version 2.1.1, Android build 18; 107,842,855 bytes.
- SHA-256: `1077A6809B2F567EEE2C5D99150AC5CAD54577D32E1C5DBFC7220CC6306FA227`.
- Built from source commit `15edb1c7d828043225aced343d259c137208638a` (EAS `preview` profile).
- [EAS build fb86ef86-0374-4b2a-98d3-80c05738faf0](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/fb86ef86-0374-4b2a-98d3-80c05738faf0).
- Version and build number are from the EAS build record. The APK size matches the EAS artifact.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.1.1). The tag `v2.1.1` is on `main` at `0b68761` (merge of PR #19), which has the same app files as the build commit.
- Test build 17 (2.1.0) was checked on the developer's phone. Build 18 adds the tab-speed fix; a phone test of build 18 is not recorded yet.

### What changed

- **Tabs open instantly.** Bulsa reads your records once at start and re-reads only after you save something, so switching tabs is immediate and never shows "Reading your records…".
- **Smoother moving around.** After saving you return to where you were, with a short "Saved" message. Back never walks through old copies of screens, a double tap opens one screen, and View Wallet Activity returns to the wallet.
- **No lost typing.** Leaving a form with changes asks "Discard changes?".
- **One confirmation style** across the app, with clear Delete / Keep buttons.

## 2.0.0 — Android Build 16

Released December 13, 2026. This release brings a new visual design to every screen.

### Android Release

- APK: `Bulsa-2.0.0.apk`, package `com.marvinmanasan.bulsa`, version 2.0.0, Android build 16; 107,810,079 bytes.
- SHA-256: `DECF51E7CBCDC966B4677EFC8A6F42757B3B7160F2551017A71E2C9AA64BBE1E`.
- Built from source commit `6bbec9df27ff177605521d67590838d874887c20` (EAS `preview` profile) using the existing EAS-managed Android credentials.
- [EAS build 357cc25c-c8c3-46be-ac38-271930f09492](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/357cc25c-c8c3-46be-ac38-271930f09492).
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.0.0). The tag `v2.0.0` is on `main` at `acab1a4` (merge of PR #16), which has the same files as the build commit.
- Version and build number are from the EAS build record. The APK size matches the EAS artifact.
- Tested by the developer on their own Android phone with the same code as test builds 14 and 15, which were approved. Build 16 changes only the version label.

### A new look for Bulsa

- **One clean, consistent design.** Every screen uses the same warm look, fewer words and simple icons, with one main button at the bottom. Optional fields such as the fee, the note and the date stay hidden until you tap them.
- **Light and dark mode** on every screen.
- **Fits your phone.** Layouts adjust to small and large phones and follow your phone's text size. Category buttons no longer split words, and large peso totals stay on one line.
- **Easier-to-read amounts.** Peso amounts are compact, and review popups always show the full new amount; on small screens it moves to the next line instead of being cut off.

### What else is new

- **Less typing.** Bulsa remembers the wallet you last used for expenses, income and transfers. With only one or two wallets it picks them for you. Most reasons are one tap. Custom-date limits end at month's end.
- **Wallet details and Adjust Balance, redesigned.** A wallet shows its balance, the Include switch and its actions in one place. Adjust Balance shows how far your real balance is from the recorded one as you type.
- **Icons for your own categories.** Choose one of 20 icons when you add or edit a category. Backups keep the icon, and older backups still restore.
- **Restore a hidden wallet in one tap** from the Hidden wallets list.
- **Simpler Reset.** After Preview Selection, one popup asks Delete Selected Records or Keep Records. Restoring a backup still asks you to type RESTORE.

## 1.3.0 — Android Build 11

- **Split a Total Budget adjustment across wallets.** Choose one wallet for the full change or enter a portion for each selected wallet. **Set Exact Total Budget** names the total you are setting, and an outdated review offers a refresh before you can confirm again.
- **Spending limits save the category caps shown in Review.** An unfinished cap left in the editor after tapping Back stays out of the saved limit.
- **Backups with transfer fees.** Saving, sharing or restoring a backup no longer fails after you record a transfer with a fee.
- **Clearer adjustment details.** Activity shows **Adjustment Amount** and **Wallet Balance After Adjustment**.
- **Category limits checked earlier**, on the Category Limits step.
- **New Plan for Custom Dates** is in the Spending Limits row when you have no custom plan yet.

## 1.2.5 — Android Build 10

Released December 9, 2026. This release redesigns the Budgets tab and adds step-by-step spending limits and editable savings goals.

### Android Release

- APK: `Bulsa-1.2.5.apk`, package `com.marvinmanasan.bulsa`, version 1.2.5, Android build 10; 107,680,819 bytes.
- SHA-256: `4F2C98757D382DC6C551D6AE68A347BE9721F5A1650C34E831BD7A3FF1062909`.
- Built from source commit `60c53d6f4fd739a8961b5249bf4737307f912e22` (EAS `preview` profile) using the existing EAS-managed Android credentials.
- [EAS build 2643cca1-0ffe-496c-a600-2fbfc80941ac](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/2643cca1-0ffe-496c-a600-2fbfc80941ac). EAS lists this build's expiration as December 22, 2026.
- [Download from GitHub Releases](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v1.2.5). The tag `v1.2.5` is on `main` at `7e1befd`, which has the same files as the build commit.
- The package, version and build number were read from the APK file. Its size matches the EAS artifact.
- Tested by the developer on their own Android phone: installed as an update over 1.2.4 with existing data, and used offline. Everything worked.

### What changed

- **Budgets redesign.** The tab opens on one status card: what is left to spend, with one main button. A short **Manage** list holds Category Limits, Spending Plans, Spending Limits, Savings Goals and Monthly Limit History. The Spending Limits row opens on its own when you have saved limits. Returning to Budgets keeps what you see and any open rows while it refreshes.
- **Spending limit steps.** Setting a spending limit is now four steps: Amount, Timeline, optional Category Limits, then Review. Editing opens on Review. The custom timeline is called **Custom Dates**. **New Plan for Custom Dates** starts with it already picked.
- **Category limits.** The Category Limits editor shows the month's totals first. **Add Category Limit** opens the category choices in a popup.
- **Savings goals.** Each savings goal card has an **Edit** button. Deleting a goal uses the trash button and the same confirmation dialog as spending limits. The old Manage Goal menu is gone. Screen readers now announce the Savings screen's progress bar.
- **Fixes.** Past spending limits now show a dash between their dates (for example, Dec 1 – Dec 7). Before, a question mark showed there by mistake. While a spending limit is being deleted, the button now reads **Deleting…** instead of "Deleting?".
- Create daily, weekly, monthly, and custom-date spending limits from one form. Category limits are visible and optional during setup.
- Use the Budgets tab to see the active plan, spending progress, category breakdown, and saved plans. Custom dates are inside the spending limit form.
- Edit or delete limits and goals. Track multiple savings goals with separate progress, deadlines, and contributions.
- Turn on **Show on expense form** to see the applicable plan and projected remaining balance.
- SQLite upgrades preserve existing limits and savings. Backup version 5 includes the new timelines and deleted-month settings and accepts earlier supported formats.

## 1.2.4 — Android Build 9

Prepared December 4, 2026. This patch adds optional transfer fees and improves income entry and database upgrade recovery.

### Android Release

- Internal APK: `Bulsa-1.2.4.apk`, package `com.marvinmanasan.bulsa`, version 1.2.4, Android build 9; 107,644,771 bytes.
- SHA-256: `2F728F9926306676B2CF09518A364363BA5E860AED8C098341DD0882A4ECD3EF`.
- Built from source commit `6835d8e6045c0ca169ca11142fcaa2049c334bb2` using the existing EAS-managed Android credentials.
- [EAS build 89046113-595b-4a38-9e96-d50ffc5bfa3c](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/89046113-595b-4a38-9e96-d50ffc5bfa3c).
- [Download the internal APK](https://expo.dev/artifacts/eas/56Ga-H1cEw2_q0eh3d13a2QhBx2qSsTSMGznnaASZzo.apk). EAS lists this build's expiration as December 17, 2026.
- The downloaded APK contains `AndroidManifest.xml`, `classes.dex` and `assets/index.android.bundle`; all 1,319 archive entries streamed without read errors. Device installation and signer comparison were not verified.

### What changed

- Add an optional Transfer / Cash-out fee beneath Amount. Bulsa deducts it from the source wallet and records it as a **Transfer Fee** expense.
- Transfer fees count toward monthly spending and category budgets. Transfer and fee save together, with the same Activity timestamp.
- Transfer review shows transfer amount, fee, total source debit, wallet balances and Total Budget in aligned before/after columns.
- Income can go into a visible wallet without a starting balance. Bulsa starts that wallet at ₱0.00 and adds the income.
- New income uses a review screen before saving. Expense review identifies its wallet as the payment method.
- SQLite upgrades repair duplicate `createdAt` columns, assign unlinked transactions to Cash and normalize legacy saved times.
- Month totals skip an intermediate filtered-array allocation while preserving the existing amounts.
- Expo Doctor is pinned as a local development dependency and included in the lockfile.

### Verification

- All 61 automated scripts, Expo lint, TypeScript, Expo Doctor (20/20) and Android JavaScript export passed on December 4, 2026.
- Android export bundled 1,753 modules. This is a JavaScript export, not APK or device verification.
- No emulator or physical-device acceptance is claimed by these notes.

## 1.2.3 — Android Build 8

Prepared December 3, 2026. This release follows 1.2.2 and brings the recent wallet, Activity, category and monthly-spending improvements together.

### Android Release

- APK: `Bulsa-1.2.3.apk`, package `com.marvinmanasan.bulsa`, version 1.2.3, Android build 8; 107,634,315 bytes.
- SHA-256: `1ac1b0c7c1d46aec836b9c327dc8aaab5cce8006cdc6f6ca57115931aced83e6`; the matching checksum file is attached to the release.
- Built from source commit `9cd054ab4ede8e17e2316dee77820169b2c0372d` using Bulsa’s existing EAS-managed Android signing key.
- [Expo build 4d1d09fa-f9c5-410a-9621-4d7c8ae91746](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/4d1d09fa-f9c5-410a-9621-4d7c8ae91746). ZIP integrity and Android signature verification passed; certificate SHA-256 matches the previous Bulsa APK (`c903267de361c343f3a859898a6fa1ac4d61487b10c5fa1e7415ce42ece77920`).
- [Download Bulsa-1.2.3.apk](https://github.com/marvinmanasan/BudgetTracker/releases/download/v1.2.3/Bulsa-1.2.3.apk).

### Wallets and Activity

- Cash is now the default wallet. Existing entries that were previously unassigned move to Cash during the preserving database migration; their amounts and the combined Total Budget remain unchanged. Cash cannot be renamed or deleted.
- New Activity records show the time they were saved. Older records keep their original data and are labeled **Time not saved** instead of receiving an invented time.
- Activity shows a spending-by-category summary by default, with month and wallet scope. The day/week/month/year income and expense summary stays on Overview.

### Categories and Monthly Spending

- Expense, income-source and category-limit choices use a shared, responsive chip design with clearer grouping, icons and visible selected states.
- Monthly spending limit cards are hidden on the expense form by default. One setting in Monthly Spending Limit can show or hide the card across months.
- The monthly spending card includes a progress bar and accessible progress value, including clear zero-limit and over-limit states.
- Activity filters distinguish expense categories from income sources. Category totals remain expense-only; transfers and balance corrections are excluded.

### Data Compatibility and Verification

- The database now migrates through schema 9. Existing unassigned entries are assigned to Cash without changing overall totals; historical activity times remain unknown. Backups use version 3 and continue to accept older supported backup versions.
- APK metadata, package name, version and build number were verified. The signer matches the previous Bulsa APK.
- Current `main` adds SDK 58-compatible packages and non-breaking npm audit fixes after the APK source commit. Expo Doctor passed 20/20 checks; Expo dependency validation, the full automated suite, lint and TypeScript passed. Three moderate findings remain in Expo's toolchain; npm offered to clear them only by downgrading Expo to SDK 52, so that breaking downgrade was not applied.
- The published APK is build 8 from commit `9cd054a`; the later dependency fixes are in current `main` and are not included in this APK. Current `main` is prepared with Android version code 9 for the next build.
- Emulator installation, offline launch, saved-data upgrade acceptance, spoken TalkBack and physical-device/first-time-user checks are not claimed unless completed and recorded here.

## 1.2.2 — Android Build 7

Published November 28, 2026. Version **1.2.2**, Android build **7**.

- [Download Bulsa-1.2.2.apk](https://github.com/marvinmanasan/BudgetTracker/releases/download/v1.2.2/Bulsa-1.2.2.apk), 107,593,723 bytes; matching SHA-256 file is attached to the release.
- SHA-256: `220ded6ce274abbf6b30bae1b5cdd5c7f8415bcb71733e8c654032f84c005273`.
- Built source: `f3649b83e888afc1b5f01f04e3803786e9651d5d`. Subsequent release-documentation edits do not change app code.
- [Expo build 8b4de0af-8d40-481b-9edd-d35be6c95ce1](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/8b4de0af-8d40-481b-9edd-d35be6c95ce1). Supplied APK matches the finished Expo artifact byte for byte.
- ZIP integrity and Android signature verification passed. Signing certificate matches earlier Bulsa releases; install-as-update succeeded. Native smoke checks observed the polished Wallets screen and a standalone cold launch in airplane mode with Wi-Fi disabled. Network settings were restored, and financial/preference rows stayed unchanged during the read-only smoke test.

### Wallets

- Total Budget appears first, with a nearby Adjust action and on-demand balance explanation. Included hidden wallets and nonzero unassigned money remain visible in context.
- Add Wallet and Adjust reuse the same primary/secondary button styles as other tabs. Transfer has a coordinated warm surface; compact wallet cards use cash/wallet icons, readable balances and Included/Excluded badges.
- Inclusion switches live in wallet details, reducing accidental changes from the list. Tapping a wallet still opens its full management screen; an unset wallet also offers a separate Set Balance shortcut.
- Wallet accessibility labels include the balance/setup state, inclusion and hidden status. Long names and larger text can wrap.

### Savings

- Manage Goal, opposite Back, opens a compact action sheet with labeled Edit/Delete icon rows, a close control and outside-tap/Android Back dismissal.
- Delete Goal opens a separate confirmation naming the goal, saved amount, target and number of associated records. Cancel changes nothing. Empty goals use a clear goal-only confirmation.
- Confirmed deletion removes only that goal and its savings records. Wallet balances, income, spending, other goals and budgets stay unchanged. Changed or deleted records reject an outdated confirmation; failed writes roll back the entire deletion.
- Successful deletion returns to the empty Savings state so a fresh goal starts without old progress.

### Verification and Limits

- 54 automated scripts, Expo lint, TypeScript and Android production JavaScript bundling passed before publication. Independent source review found no remaining blocker.
- Expo Go walkthroughs covered goal creation/contribution/correction/deletion, management-sheet transitions, wallet setup/management paths, Light/Dark wallet layouts and 150% text. Fictional populated data covered long names, negative/excluded/hidden wallets and unassigned money; original databases/settings were restored and hash-verified.
- Removed the Wallets list's unused write handler/save hook and repeated switch/status rows. Goal deletion calculates the frozen confirmation total once per opening. No new dependency, database schema or backup-format change; no runtime-speed or APK-size improvement is claimed.
- This combines source/Expo Go verification with a bounded build-7 native smoke test. Full standalone regression, spoken TalkBack, physical-device/first-time-user acceptance and tablet layout remain open. A fresh pre-install data comparison was unavailable because the initial ADB backup was denied; no financial records were edited during the release smoke test.
- Existing Savings limitations remain: one active goal, future-dated contributions count immediately, and Back can discard an unsaved goal/contribution draft. Those follow-ups are not addressed by this patch.

## 1.2.1 — Android Build 6

Patch release prepared November 28, 2026, including the latest QA fixes and a separately versioned Android APK. The older 1.2.0 release remains available for reference.

- APK: `Bulsa-1.2.1.apk`, 107,581,727 bytes.
- SHA-256: `ade61b69aa439166f4f9785e1cd80c9cfe73aad84073a3faede6321d90f6c051`.
- Built source: `cd94c7fba5d7772a9b37d630ffbe1d80c369b0fc`; later release-documentation changes do not change app code.
- EAS build: [3933e61d-3749-4990-ab0a-3a98af9e837e](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/3933e61d-3749-4990-ab0a-3a98af9e837e).
- ZIP and Android signature verification passed. Signing certificate matches 1.2.0; in-place installation retained saved files. Build 6 native cold-entry balance correction saved once and returned to Wallets with the exact expected total.

- Recovery copies are verified before becoming available. Incomplete newer files no longer hide readable older copies; older/newest copies can be selected with their timestamps.
- Back from spending-plan review retains entered details. Leaving an edited plan asks before discarding changes, and saves/deletes guard against immediate repeated actions.
- New or renamed spending plans accept up to 80 characters. Existing longer names remain readable and can be shortened without silently truncating saved records.
- Expense/Income selection has a persistent check and border in both themes. Month, category and reset choices expose their selected state to accessibility services.
- Successful total-balance corrections close their review and return to Wallets when there is no previous screen. Failed saves retain the review for retry.
- Financial calculations, database schema and dependencies remain unchanged.

Validation: 50 automated scripts, lint, TypeScript and Android bundling passed during preparation. The preceding internal QA APK covered wallet transfers, income correction/Undo, savings, spending plans, monthly/category limits, backup/restore and recovery fallback; build 6 additionally passed the final no-history navigation retest. Spoken TalkBack, physical-phone/participant acceptance and the exhaustive device/failure matrix remain open.

## 1.2.0 — Android Build 5

Release date: November 27, 2026. This update brings the Budgets and mobile-clarity improvements together with the signed Android APK and matching SHA-256 file.

### Android Release

- EAS build: [5b523a17-1b3d-4d08-8364-b3a3b962546c](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/5b523a17-1b3d-4d08-8364-b3a3b962546c).
- Built app source: `166e78ef1cecc1d49a5bb7a98d0537436d753948`. Subsequent preparation changes affect documentation/ignore rules only.
- APK: `Bulsa-1.2.0.apk`, 107,575,835 bytes. ZIP integrity passed.
- SHA-256: `3481392ddc1c595a3f3f2afd1134aec09bb347a218d8f227f6a2e106c2c80059`. GitHub upload digest matches this file; a matching checksum file is attached.
- Bounded native observation: Dark Overview with the written-date segmented summary and retained total. Full accessibility/physical-device acceptance remains open below.

### Budgets and Savings

- Create a named spending plan with an inclusive start/end date and a limit, including zero. All recorded expenses in those dates count, across wallets and General.
- Review the dates, limit and existing spending before Save; edit saved plans and delete a custom plan after confirmation. Deleting a plan preserves expenses and wallet balances.
- Overlapping custom plans are rejected. Overview shows the active plan and returns to the monthly plan after it ends; saved upcoming/ended plans remain reachable through Switch Plan.
- Monthly setup, category actions, history and Savings links have simpler placement. Existing monthly limits/category allocations remain intact.
- Active, upcoming, ended, exact-limit and overspent plans explain their amounts in context. Correcting dates, cancelling calendars and returning from review retain drafts.
- Add an optional savings target date, with reached/today/passed status. Savings stays separate from wallet money.

### Everyday Use

- The existing Overview Income/Expenses pair now switches between Day, Week, Month and Year, starting with Today. Previous/next arrows navigate the dates; category details expand inline. Weeks run Monday–Sunday.
- The summary uses full written dates, such as November 1–30, 2026, with larger text. Typed dates remain MM-DD-YYYY.
- New expenses show a review popup with amount, wallet, category, date, payment method and note. Confirm Expense saves; Keep Editing retains the draft.
- Edit Total Budget supports Add Amount, Subtract Amount and Set Exact Balance. Corrections affect one selected included wallet and do not create income or spending.
- Transfer entry shows the selected wallets' balances alongside its existing before/after review.
- Android calendar actions accompany transaction, transfer, custom-plan and savings dates; manual entry remains available. Other platforms retain typed entry.
- Wallets removes repeated explanatory paragraphs. About Your Balances contains the explanation; a nonzero General balance appears as Unassigned Money. General remains included in accounting.
- Secondary buttons have warm fills and visible borders in Light/Dark. Selected and destructive styles retain readable text. Date navigation preserves measured loading height; full device confirmation of the reported flashing remains open.

### Data Protection and Performance

- Financial schema 7 adds custom plans and savings deadlines through preserving migrations.
- Financial backup v2 includes those additions and accepts legacy v1 imports. Importing an older file replaces financial data and removes custom plans/deadlines absent from that file; the restore preview explains this.
- Existing atomic writes, stale-preview checks, stable IDs and duplicate-save locks remain in place.
- Period totals aggregate income and expenses in one memoized pass. Hidden category results are not recalculated during loading. No dependencies were added; no phone-speed or APK-size improvement is claimed.

### Verification and Remaining Acceptance

- All 48 automated scripts, Expo lint, TypeScript and whitespace checks passed during preparation on November 27. A separate source review found no blocking defect. These results do not establish the pending APK/device checks.
- Earlier local automated checks covered actual SQLite upgrades, rollback/retry, inclusive dates, overlap conflicts, backups, safe money and reviewed UI flows. Earlier emulator observations covered bounded plan flows and Light Overview/Wallets, not complete release acceptance.
- Signed APK package/version verified as com.marvinmanasan.bulsa, 1.2.0/build 5. Its signature verifies and release certificate matches build 4.
- In-place build-4 upgrade preserved every one of 19 fictional financial rows plus saved preferences; schema 6 migrated to 7. Airplane-mode cold launch and Android reboot retained the expected ₱3,050.25 total and exact rows. The original emulator data/preferences were restored and compared afterward.
- Still pending: native backup-v2 picker restore and complete changed-form/calendar journeys on this APK.
- Also open: complete changed-form Light/Dark and large-text checks, spoken TalkBack, rapid native saves, physical-phone and first-time-user testing, and direct reproduction/recheck of the supplied month-flashing video.

## 1.1.0 — Published Android Build 4

Updated November 15, 2026. These notes cover all implemented changes since v1.0.0 across Batches 1–8 and the verification work in Batch 9. The Android download is version 1.1.0, build 4. Unfinished acceptance checks are listed explicitly below.

### Android Release

- APK: `Bulsa-1.1.0.apk`, package `com.marvinmanasan.bulsa`, version 1.1.0, version code 4.
- Built by EAS from source commit `3e52a2f0b4777b96b4010c52edbafff783fb7e2b`; subsequent release documentation does not change app code.
- Build: [984e4fec-c034-4d56-816a-3001bb0b5eb6](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/984e4fec-c034-4d56-816a-3001bb0b5eb6).
- SHA-256: `3525c1acef890e717cdea0a2d311ca9a03bb857fe33631198ae8780e5acd50ac`.
- APK signature verifies and matches the published v1.0.0 release key. ZIP integrity passed.
- Testing uses the Bulsa Android 16 emulator. Physical-device and spoken accessibility acceptance remain separate checks.

### Overview and First Use

- Add Expense and Add Income open their matching forms directly beneath Total Budget.
- Daily actions have equal touch targets and stack when space is limited.
- Settings has a labeled gear. The personal greeting and tagline remain on Overview.
- Start With Your Wallets appears while every named wallet is awaiting its starting balance. A saved zero starting balance counts as setup.
- First use begins with choosing where money is kept. Starting-balance examples appear beside the amount field.
- General uses the same name throughout the app, counts in Total Budget and supports negative balances.

### Wallets and Transfers

- Wallets has its own bottom tab, with Add Wallet and Transfer Money near the top.
- Cash stays first. Arrange Wallets supports dragging a handle to reorder the other visible wallets, with automatic saving and screen-reader move actions.
- Saved wallet order is reused by transaction pickers, transfers and financial reviews.
- Arrange Wallets provides Back and Done controls.
- Wallet sits directly below Amount in the transaction form.
- Set Up Cash accepts a zero opening and returns to the existing transaction draft with Cash selected.
- Duplicate wallet-name feedback appears beside Wallet Name and clears when the name is edited. Saving rechecks uniqueness.
- Transfer setup retains the draft while configuring wallets and allows zero-balance destinations.
- Review Transfer shows the amount, source and destination balances, and Total Budget. Included/excluded wallet transfers explain the change to Total Budget.
- Confirm Transfer and Keep Editing remain outside the scrolling review details.
- Wallet balance corrections and hidden-wallet management remain available from Wallets.

### Activity

- Search, Filters and Select lead into the dated record list.
- Saved order is preserved across record types, rapid saves and changes to the device clock.
- Saved entries receive a short wallet-specific confirmation. Old feedback clears when leaving or starting another action.
- No Matching Records and Clear Filters handle empty search/filter results.
- The large global spending summary was removed from Activity.
- Bulk reset is accessed through Settings → Your Records → Reset Selected Data, with its preview and typed confirmation.
- Touch and hold selects an expense or income. Select also provides an explicit way to choose records.
- Single-record deletion Undo survives navigation until it is used, dismissed or the app closes.
- Multiple-record deletion retains its balance review and separate confirmation.
- Filters support staged Apply/Clear actions, useful historical payment choices, month navigation and outside-tap dismissal.

### Forms, Navigation and Appearance

- Navigation uses the mounted screen's router after Android font-size changes. Transfer waits for readiness and blocks duplicate navigation from rapid presses.
- Tab labels wrap and switch to two rows when needed. Controls retain selected states, spoken names and minimum touch targets.
- Tab icons render with theme-aware colors in Light, Dark and System appearance.
- Invalid transaction amounts and dates show specific field messages and focus/scroll to the first error. Impossible calendar dates have a distinct explanation.
- Changed transaction drafts offer Keep Editing or Discard Entry on Back. Clean drafts leave immediately.
- Unavailable expense wallets retain their disabled accessibility state, readable balances and reasons, and omit the chevron.
- Shared centered review popups retain the previous screen as context.

### Budgets and Savings

- Budget status uses Left to Spend, Over Limit and At Your Limit.
- A missing monthly limit presents one setup action. Category limits become available after a monthly limit exists, including a zero limit.
- Save Category Limit replaces the staged allocation/list-save flow with one save action.
- Everything Else is recalculated from the remaining monthly allocation. Over-allocation is rejected, with the existing plan preserved.
- Category editing and removal remain available.
- Savings contributions can be edited or deleted individually with review and stale-data checks.
- Savings records track savings independently of wallet balances and Total Budget.

### Backup, Restore and Data Protection

- Save Backup to Device is the primary export action. Share Backup is secondary.
- Backup names use Bulsa-Backup-MM-DD-YYYY.json.
- Expo Go saves through Android's folder picker. A local Android adapter implements the one-step document picker for standalone builds.
- Success is shown after the write completes. Cancellation and write failure are handled separately.
- Backups retain version 1 format, size validation, financial records, activity ordering and custom expense/income choices.
- Restore retains its replacement preview, typed RESTORE confirmation and verified local safety copy.
- The latest restore safety copy remains discoverable after device clock changes.
- Financial edits, deletions, adjustments and resets retain stale-preview protection and atomic storage writes.
- Custom choices migrate into the financial database with rollback and retry protection.
- Upgrade checks cover existing records, wallet identifiers, custom choices, settings and derived balances.
- Stored integer-centavo calculations and wallet inclusion rules are preserved.

### Performance

- Activity reuses its sorted record list while search text and other filters change.
- Opening a single record skips building global ordering metadata.
- Transaction drafts reuse monthly spending totals until the month or ledger changes.
- Result-equivalence checks preserved wallet scope, filters, record ordering and unchanged source data.
- A paired Windows Node benchmark with 20,000 records measured seven search updates at a median 441.79 ms before and 65.01 ms after. Single-record detail logic measured 5.81 ms before and 0.39 ms after.
- The comparable production JavaScript export grew by 366 bytes, from 2,854,710 to 2,855,076 bytes. Phone frame rate, memory and APK-size measurements remain for native acceptance.

### Verification Recorded

- All 43 automated check scripts, Expo lint, TypeScript and Android JavaScript export passed.
- The complete fake-money sequence matched its expected results in disposable SQLite storage, including the unchanged ₱1,050.25 included-wallet transfer total, excluded-wallet adjustments and the final ₱375.75 Total Budget.
- Category checks saved Food at ₱60, edited it to ₱70 and rejected an extra ₱31 allocation against a ₱100 monthly limit.
- Checks cover editing, deletion/restore, persistence after reopening, clean-database backup restore, interrupted writes, stale approvals and older-schema upgrades.
- Android 16 Expo Go checks confirmed transfer/inclusion effects, the final ₱375.75 total and ₱50.25 Over Limit. Temporary test records were removed by restoring the saved original ledger.
- Six tab-layout captures at 320/411 layout units and 100%/150%/200% text showed readable labels and minimum touch targets.
- Icons were checked in Light, Dark and System with both system appearances.
- The optimized Activity search and Clear Filters passed an Expo Go smoke test without writing financial records.
- The navigation crash was reproduced on the original signed 1.1.0 build 3. A locally signed QA APK passed repeated 100%–200% changes, rapid presses, Back and cold-launch checks with all 58 fictional fixture rows preserved.

### Release APK Verification

- Release build 4 compiled successfully, including the standalone backup adapter. The published v1.0.0 APK upgraded in place without clearing data; every legacy financial row, wallet identifier, custom choice and preference matched, with the expected ₱941.67 Total Budget.
- In airplane mode, the signed APK saved a populated backup to Downloads through the one-step file picker, showed success after writing, and cancelled a second export without success feedback. The saved JSON matched every financial table, custom choice and activity position.
- Offline force-stop/relaunch and Android reboot retained the fixture's ₱941.67 Total Budget, income, spending and savings. These checks do not measure physical-phone performance.
- At 320 layout units, two running 100% → 200% → 100% font-change cycles opened Transfer Money and returned with Android Back, retaining the expected total without a fatal/router error. Six native tab captures cover 320/411 units and 100%/150%/200% text.
- The saved Downloads file restored through the picker and typed confirmation into a clean test app. All financial tables, custom choices and activity positions matched the file exactly.
- The emulator's original records, wallet identifiers and preferences were restored and compared after QA. The latest release APK remains installed on Bulsa Android 16.

### Remaining Android Release Checks

- Complete large-text transfer-review checks and the final native category-error check. Earlier automation was interrupted or could not establish the result.
- Listen to TalkBack errors, labels and selected-state announcements; finish large-text field focus and last-row scroll reachability.
- Complete the native Cash setup/double-save/duplicate-name trials and the Activity transfer → adjustment → delete → tab change → Undo journey.
- Finish physical-phone animation/touch checks, reduced-motion acceptance and a first-time usability test.

These checks remain open until their actual outcomes are recorded. Local plans, QA screenshots, financial fixtures and signing material are kept outside the public repository.
