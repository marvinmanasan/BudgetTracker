# Change log

A running record of changes to Bulsa: what changed, why, how it was checked, and what is still open. Read this before changing a screen listed here. Add new entries at the top, using the same headings.

---

## 2027-01-01 — Every size change tested, and four more size bugs fixed (3.2.1, build 30, not published)

- **Why.** After the bug with Save Settings the owner asked for a check of every situation in which the size can change.
- **Tiles in Budgets** stayed at half width after a change to Comfortable, and one below another after a change back. Their `flexBasis` followed the width, and Yoga keeps its first value. They use `width` now, and so do the amounts of the payday screen and the dates of the bill sheet.
- **Last tab on a second row.** After scaling, a page could be a part of a pixel wide, and Android draws whole pixels, so four tabs that fit exactly no longer did. A phone of 720 pixels showed it in Compact, and one of 432 dp in Auto. `wholePixels` picks the nearest scale with a whole page, and `columnWidth` leaves a hair free.
- **Old window width.** React Native's window size stayed the old one when the window changed while Bulsa was open (foldables, two apps side by side). `useWindow` and `FitRoot` take the measured page from the safe-area library.
- **Two Settings pages.** What's New opened a second Settings above the first. The first kept its older choices, and saving there would have brought them back. What's New now returns to a page that is already open.
- **How it was checked,** as an installed app (the x86_64 test build with the new JavaScript, on Bulsa_API_36, fictional records). Each page was photographed after a live change and again after a restart at the same size, and the two pictures compared. All six changes between Auto, Compact and Comfortable, 11 pictures each, on a 720 x 1600 screen: 59 of 66 matched by themselves, and 7 scrolled pages were the same but had stopped a few pixels apart. All 38 screens with the window changed while open, narrower and wider: the only differences were a start picture, repeated and right, and the keyboard focus of New limit. 15 widths from 350 to 468 dp changed while open, eight screen shapes, 1.3× and 2× text, and half the height. Also a name being typed, six quick changes in a row, leaving without saving, theme and size in one save, the review of an expense, the Undo message, dragging quick adds and wallets in each size, and App Lock. The bugs were first seen in pictures or failing checks. All 122 checks, lint and types.
- Known and unchanged: Android starts Bulsa's page again when the phone's text size or display size changes, so an entry that was not saved is lost.
- Still open: a real phone, a real foldable, and Android's own split screen.

---

## 2027-01-01 — Size keeps the bottom buttons, and expenses and income on Overview (not published)

- **Bug in 3.2.0.** After a change of Size from Auto or Compact to Comfortable, Save Settings and the tab bar ended below the screen until Bulsa was closed and opened again. Records were never affected.
- **Cause.** `FitView` had a width and height in percent at most scales, but `flex: 1` at scale 1. Yoga keeps the first height it works out for flex (`computedFlexBasis`), so the taller height of the earlier scale stayed: 2740 px on a screen of 2400.
- **Fix.** `fitBox` in `src/lib/fit.ts` gives every scale a width and a height, so only the values change. The same covers a change of text size or window that crosses scale 1.
- **Overview** shows expenses and income by day, week, month and year again (`overview-totals.tsx`), between the limit card and Your thread. It uses the `PeriodSummary` of Activity without its categories, and has its own dates.
- **Expenses left, income right** on Overview, in Activity's Summary and in Compare months. The rest of Summary is as before.
- **How it was checked.** The bug was first repeated in the installed 3.2.0 at 360 dp. New checks failed before the change and pass now. All 122 checks, lint and types. In Expo Go on Bulsa_API_36 with fictional records: all six changes between the sizes at 360 dp, and three each at 320 and 432 dp, with Save Settings and the four tabs measured on the screen after each; the new section in all six looks, at 320 dp and with 2× text; every period, an earlier month and Back to Today; Activity's Summary and Compare months.
- Still open: this change as an installed app, and on a real phone.

---

## 2027-01-01 — Bulsa 3.2.0 (Android build 29) released, with its documents

- **Why.** The user guide, README, architecture, features and data model did not name every new part of 3.2.0.
- **User guide:** the home screen widget, holding a quick add for another price, offered quick adds, sums, Size, phone reminders, Export to Spreadsheet, the shared row in Activity and the row of wallets not set up.
- **Architecture and data model:** sizing (`fit.ts`, `use-fit.tsx`), the modules `bulsa-widget` and `bulsa-notices`, `index.js`, and the new settings.
- **README, features and release notes** name 3.2.0 as the latest release, with the size, SHA-256 and build commit of the APK. The APK is build 29, unchanged since it was tested.
- **How it was checked.** Each statement was compared with the code. All 122 checks, types, and lint without errors in the tracked files. The app itself did not change.
- Still open: a real phone.

---

## 2026-12-31 — One layout on every phone, a widget, bill notifications, sums and a spreadsheet (3.2.0, build 29)

- **Why.** On the owner's phone (360 dp wide) everything looked larger than on the 411 dp design, and Quick add fell from three columns to two. The new layout was drawn first, before and after, on that width.
- **Size.** The whole app is laid out on a screen of window ÷ scale and drawn at that scale by one transform at the root and in each Modal (`src/lib/fit.ts`, `src/hooks/use-fit.tsx`). The scale is width ÷ 411, from 0.86 to 1.1; tablets keep 1. Small text is never drawn under 12 dp. Large text in the phone's settings is never made smaller. Settings has Size: Auto, Compact, Comfortable (`appSize`). `useWindow`, `SafeArea` and `KeyboardRoom` replace the parts of React Native and of the safe-area library that measure the real screen; dragging divides by the scale.
- **Shorter tabs.** Activity: Search, Filters and Select in one row. Budgets: icon beside the name. Wallets: Adjust beside the caption, and wallets without a balance in one row that opens. Overview: one line for a month without a limit, smaller quick adds, and "spent today" under the total. The wallet bar shows only from two wallets with money.
- **Hold a quick add** for another price once. **Sums** ("45+30.50") work in every amount field and are exact to the centavo (`parseAmountToCentavos`); the big amount field has a + button and shows the sum. After the same expense three times in 60 days, a card offers a quick add (`quick-suggestion.ts`).
- **Widget** (`modules/bulsa-widget`, `src/services/widget-task.ts`). A tap runs the normal save without a screen, through React Native's headless task. Its service answers `START_NOT_STICKY`: the usual answer makes Android repeat a tap whose save was cut off, which could save an expense twice. A double tap saves once. Undo removes that record only, and only unchanged. With App Lock, and for a chip that still has a question, the tap opens Bulsa, which asks (`OpenActivity` notes the chip; other apps cannot open it).
- **Bill notifications** (`modules/bulsa-notices`, `src/lib/bill-notices.ts`), off by default, with a switch in Bills. No amounts, and no names while App Lock is on. They use inexact alarms, so no exact-alarm permission, and come back after a restart, an update or a change of the clock. No package was added.
- **Spreadsheet** (`src/lib/csv.ts`) in Backup and Restore. A text that starts like a formula gets an apostrophe.
- **New permissions:** `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `FOREGROUND_SERVICE`. The privacy policy names them.
- New optional settings: `appSize`, `quickSuggestionsSeen`, `billNotices`. Database, records and backup format are as before.
- **Also fixed:** the ₱ in the big amount field stood lower than the figures.
- **How it was checked.** All 122 checks, six of them new, lint and types. As an installed app (an x86_64 release build with a test key, on Bulsa_API_36, fictional records): all six looks at 360 dp; 320 and 432 dp; 2× text; 17 screens; forms and a pop-up over a docked keyboard at 320 and 360 dp; dragging quick adds and wallets.
- **Widget, installed:** a tap with Bulsa closed saved one record, a double tap one record, and Undo removed only that one. With App Lock the PIN came first, then the question, and nothing was saved in between.
- **Notifications, installed:** set for 9:00 on both days, set again after a restart signal, shown without an amount, and a tap opened Bills.
- **Records:** 3.1.0 data with 1,022 records opened in this version with all 21 tables and the settings the same. 2,500 random taps, no crash.
- **Speed, 1,022 records:** late frames in 18 switches of the Activity views 24% and 15%, in 18 tab switches 28%. Best cold start 1.31 s, and 1.32 s for build 28 measured in turns.
- Still open: a real phone.

---

## 2026-12-31 — Capiz, a third theme, and one calmer layout for all themes (3.2.0, build 28, not published)

- **Why.** The owner asked for a premium look with the feel of an iPhone app, first drawn and approved on 90 pictures. It uses only our own drawings and free, credited fonts.
- **Capiz** is pale shell and deep sea green, light and dark. Its pocket is glass: a still drawing and a ready-made picture (`scripts/generate-capiz.cjs`), without live blur. Titles and money use Figtree. Figtree has no ₱, so `scripts/generate-peso-font.cjs` adds one made of its own P; its license allows that.
- **One layout for Leather, Denim and Capiz** (`src/constants/shape.ts`, `raised.ts`): rounder cards, round icons, a floating tab bar, one header for inner screens (`screen-top.tsx`), and pop-ups that come up from below. Every card has the same soft black shadow, straight down; dark looks have a thin edge. Dark Leather is lighter, so its grain can be seen.
- **Total Budget** sits in a pocket or on a card (Settings). The bills are bigger, with a peso sign and no number, so they do not look like copies of real money. The card shows how much each wallet holds (`wallet-shares.ts`), but nothing about shares while amounts are hidden.
- **The limit card** has its link or Edit on the money's line, with small even gaps, on Overview and Budgets.
- **Gone, because each has another way:** "Custom dates" (New limit, then Custom), "Cancel" in New quick add (the X), "Manage Wallets" in Settings (the Wallets tab), and the pencil in the Quick add list (tap the row).
- **Moved or new:** App Lock is under Your Records. Backup shows the date of the last one, and Save is no longer fixed at the bottom. The month wrap and its shared picture name the month. Setting a starting balance has the Include switch, which saves at once.
- Nobody's theme changes by itself, and new installs start with Leather. Two optional settings are new: `totalStyle` and `newLookSeen`. Records, backups and the database are untouched.
- **Found while testing and fixed:** Android could cut off the last word of a button ("Add" for "Add category"), so button labels now have a little room (`LABEL_ROOM`). The fade over the tab bar darkened the Undo message.
- **How it was checked.** All 116 checks, five of them new, lint and types. In Expo Go on Bulsa_API_36 with fictional records: expense, income, transfer, delete and Undo, quick add and Undo, hiding amounts, filters and select; about 35 screens; the three looks, light and dark; 320, 360 and 411 dp; 2× text.
- **Speed** of 18 switches of the Activity views with 1,000 records, two rounds: late frames 21% and 18%. 3.1.1 had 18% and 14%.
- **As an installed app** (an x86_64 release build with a test key, on Bulsa_API_36, fictional records). The update from 3.1.0 with 1,022 records left all 21 tables and every setting the same. First use with an empty app, backup, restore, and App Lock with a wrong and a right PIN work. Fixed there: text slid under the small line of a long sheet, a green check stood beside "None saved yet", and the note's edge covered the sign on the front bill.
- **Speed of the installed app, 3.1.0 and 3.2.0, same records:** late frames in 18 switches of the Activity views 26% and 27%, now 17% and 15%; in 18 tab switches 35% and 31%, now 37% and 29%. Best cold start 1.30 s and 1.24 s, memory 264 and 244 MB.
- Still open: a real phone.

---

## 2026-12-31 — Large text, smoother Activity, and new categories in Quick add (3.1.1, build 27, not published)

- **Whole amounts before you confirm.** With large text a review popup could end in "…" instead of the cents. The popup's margin grew from 16 to 24 in 3.0.0, but the amount still counted on 16. Both now take their room from `popupContentWidth` in `src/lib/responsive.ts`: new and changed expenses and income, transfers, balance adjustments, Total Budget changes and the bill sheet. The saved amounts were always right.
- **Whole headings.** From Android 14, large text grows the line less than the letters, which cut off the bottoms of g, p and y. Over 1.3× a heading has a taller line (`headingText`). Room below the text was tried first and did not help. Usual text sizes look the same.
- **Calendar with large text** shows − and + under a day in place of figures that had to shrink. The line under the month now says the income of the chosen day too, at every size.
- **Activity rows** put an amount from ₱100,000.00 above the words a little earlier, because it squeezed them into four lines at 1.3×.
- **Wallets.** The "i" beside Total Budget no longer touches the words with large text.
- **Switching List, Summary and Calendar dropped frames** on the owner's phone in 3.1.0. Each switch built the next view again. The three views now stay built, and a switch changes which one shows. Summary and Calendar are built shortly after Activity opens, and wait with their changes while hidden.
- **Quick add** has **New** under its categories, with the same name and emoji window as Add Expense (`choice-editor.tsx`, taken out of `category-picker.tsx`).
- **Budgets tiles** have a lighter shadow on the light looks. Dark looks, the pocket, main buttons and other cards are as before.
- **Speed of 18 switches with 1,000 records**, Expo Go on Bulsa_API_36, before and after: late frames 31% and 18% in the first round, 25% and 14% in the second. Frames over 100 ms in the first round 8 and 3, the longest 350 and 200 ms. The first look at each view still has a short stop.
- **How it was checked.** All 111 checks, two of them new, lint and types. In Expo Go with fictional records: reviews from ₱999 to ₱1,000,000 at 2×, at 360, 384 and 411 dp; headings and tiles in both looks, light and dark; a new category from Quick add, then seen in Add Expense; and touches, search, filters and select in every view of Activity. That last test found that a hidden Calendar took the touches meant for Summary, which is fixed.
- Still open: this version as an installed app, and the switching on a real phone.

---

## 2026-12-31 — 3.1.0 published

- The [GitHub release](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.1.0) has the APK and its notes. The README, features page and release notes link to it.
- Built and signed on GitHub from `423bfb6`, which is also the tag. The download matches the file that was checked: 3.1.0, build 26, Bulsa's own key.
- Still open: a real phone, and sounds in Silent mode. Next change: say in the patch text what counts as a record.

---

## 2026-12-31 — 3.1.0 tested again as an installed app (3.1.0)

- **Phone buttons.** Android's Back, Home and Recents buttons were white on the light look, so they hardly showed. 3.0.0 has this too. React Native sets their color once at startup and Android then resets it. `bulsa-privacy` now colors them for the look on screen. Expo Go does not load that module and never showed the fault.
- **Ipon message.** When a record was saved with a phone date that was ahead, the message now names its date and says that it can be deleted.
- `semver` inside the lint tools was updated for a security warning. The 4 that remain come from `react-native-svg`, as before.
- **How it was checked.** All 109 checks. An x86_64 release build with a test key, on Bulsa_API_36 with fictional records:
  - The update from 3.0.0 with 2,000 records kept every record. In Node, databases and backups made by the code of 3.0.0 and of the earlier 3.1.0 gave the same records too, and the old code refused the new files without changing them.
  - Backup, a cut-off file, restore, reset, App Lock, icon shortcuts, 33 screens without internet, and every form in the tabs.
  - The ipon with the day changing from Sunday to Monday, the year changing, and the phone's date set back and forward. In Node, 25,073 random tries to cheat were refused.
  - Bulsa was closed 8 times during an expense and 4 times during an ipon save. Nothing was lost or half saved.
  - Both looks in light and dark, and 1.3× and 2× text.
- **Speed, 3.0.0 and 3.1.0 with the same 2,000 records:** cold start 2.12 and 2.14 s, work per frame in Activity 6.9 and 4.6 ms, memory 210 and 231 MB. The APK for one processor type is 44.0 MB.
- **Known.** In 7,500 random taps, Android once reported Bulsa as not responding while it waited for the emulator's graphics. The same taps ran twice more without it. The last round had the same.
- Still open: a real phone, and sounds in Silent mode.

---

## 2026-12-30 — Three ways to save the 52-week ipon (3.1.0)

- **Why.** ₱50 more each week ends at ₱2,600 a week, which is out of reach for students and people with a low income.
- **Now** the card asks once, before it starts. **Any amount** is picked already: one save of any size keeps the week, and a missed week restarts only the streak. **Same each week** and **Grows each week** take an amount and show the last week and the total first.
- An ipon that was already started keeps growing by ₱50. The drawing of coin stacks on the start card is gone, because the choices stand there.
- Weeks run Monday to Sunday. For Any amount they come from the date of each record. It ends after 52 calendar weeks. It has no target, so it does not count for the full alkansya patch.
- **No cheating.** `src/storage/savings.ts` refuses an old or later date, a week that has not opened, a new date for a saved record, less than a paid week's amount, and a save while the phone's date is before the ipon's newest save or the newest expense or income. What it cannot tell: whether the money was really put aside, a changed phone date when no newer record exists, and an edited backup file.
- An ipon from before this version has no start day, so its weeks stay open as they were.
- The Alkansya tile opens Savings also before the first goal. It used to skip to the goal form, which hid the ipon. Without open goals, a running ipon stands first.
- Database 19 adds `plan` and `startedOn` to `savings_goals`, and backups are now version 11.
- **How it was checked.** All 109 checks. Then in Expo Go on Bulsa_API_36 with fictional records: an ipon from database 18, starting all three ways and with an own amount, coins, a double tap, Undo, another amount, a missed week, the end of the 52 weeks, and saving with the phone's date set back. The card was looked at in Leather and Denim, light and dark, and at 1.3× and 2× text.
- The installed APK was tested later, see the entry above.

---

## 2026-12-31 — Less room above the titles (3.1.0)

- The gap between Back and a title, above the titles of the tabs, and between "bulsa" and the greeting was larger than any other gap on the page. `PAGE_TOP` and `UNDER_BACK` in `bulsa-screen.tsx` set it for every screen, and popups with a Back row follow. Buttons keep their 48 dp.

---

## 2026-12-30 — Simpler Overview, and features that show themselves (3.1.0)

- **Why.** Overview held nine sections, while Alkansya, category limits, bills and patches sat at the end of a list or did not show until they were set up.
- **Overview** keeps Total Budget, Add Expense and Add Income, Quick add, the limit card and Your thread. The list of upcoming bills became one line that shows only while a bill is late or due within 3 days.
- **Budgets** has a tile each for Bills, Alkansya, Until sahod and Category limits, also before they are set up. Everything about limits stands under **Spending limits**. "Manage" is gone, and "Spending limits" in its list is now **Saved limits**. **Patches and fabrics** shows before the first patch too; until now nothing opened the fabrics before it.
- **Activity** has List, **Summary** and Calendar. Summary took over the Day, Week, Month and Year totals from Overview, and one choice of dates now changes the totals and the categories. A tapped category opens List with that category and those dates. Compare became **Compare months**, a screen opened from Summary, because four views do not fit one row on a 360 dp phone.
- The activity of one wallet keeps its spending card, because it has no Summary.
- **Settings** opens pocket fabrics and patches from Theme.
- Records, storage, backups and the database did not change.
- **How it was checked.** All 109 checks. Then in Expo Go on Bulsa_API_36 with fictional records: the bill reminder for none, one and two bills, paying from it, every Budgets tile, an app with nothing set up, a category opened from a month and from a week, an earlier month, Compare months, one wallet's activity, both Overview switches, the hide switch and 2,000 records. Overview, Budgets and Summary were looked at in Leather light and dark, Denim light, and at 1.3× and 2× text.
- Found while testing: at 1.3× text "Expenses" broke in two on its card. The two totals now stack before that.
- The installed APK was tested later, see the entry above.

---

## 2026-12-30 — The hide switch covers balances only

- **Why.** Tapping the Total Budget pocket also hid quick add prices, income, expenses, limits, bills and savings, which made Overview hard to use.
- **Now** it hides Total Budget, the wallet balances in Wallets, and the amount in a low wallet message. The total on the small paper in the pocket also stays hidden. Every other amount shows.
- `MoneyText` no longer follows the switch by itself. Only the pocket and the wallet rows pass `hidden`.
- The month wrap keeps its own Show Amounts button.

---

## 2026-12-30 — 3.1.0 tested as an installed app (3.1.0)

- **Packages.** Seven Expo packages moved to their newest patch versions, and `minimatch` to 11.0.25. `npm audit` went from 10 warnings to 4. The rest come from the CSS reader inside `react-native-svg`. Bulsa does not use it, and no safe fix exists yet.
- **Backup screen.** Its list of contents now names bills and low wallet amounts. Backups already held them.
- **`privacy.cjs`** no longer depends on the line endings of `PRIVACY.md`, so all 109 checks pass on Windows too.
- **How it was checked.** An x86_64 release build, made on the PC with a test key, on Bulsa_API_36 with fictional records:
  - The update from 3.0.0 with 2,000 records kept every record and the total.
  - Backup and restore gave the same records back. A cut-off file was refused and changed nothing.
  - Full reset, App Lock with a PIN, the blank recent-apps preview, both icon shortcuts, and a day change at midnight on December 31.
  - Bulsa was closed 8 times during a save. No record was lost or half saved.
  - 32 screens and links opened, each control with a label. Text at 2× stayed readable on the 6 screens looked at.
- **Speed, 3.0.0 and 3.1.0 with the same 2,000 records:** cold start 2.19 and 2.28 s, memory 214 and 219 MB, dropped frames in Activity 0.6% for both, work per frame there 7.1 and 5.2 ms. The APK for one processor type grew from 43.8 to 43.9 MB.
- **Known.** Under random taps with forced screen rotation, Android sometimes reported Bulsa as not responding. 3.0.0 does the same. Bulsa was waiting for the emulator's graphics each time that could be read, so the cause is probably the emulator, but this is not proven.
- Still open: a real phone, and sounds in Silent mode.

---

## 2026-12-30 — Full test of 3.1.0, Activity search and list (3.1.0)

- **Search.** Results used to start below the spending, thread and month wrap cards, so typing seemed to do nothing. Those cards now step aside while Search has text.
- **Long lists.** Record rows in Activity no longer draw the thin edge on their icon tile. With 3,000 records, Bulsa's own work per frame fell from about 7.4 to 4.9 ms while scrolling. Dropped frames under the 12% CPU cap stayed within the normal spread between runs.
- **Emulator commands.** Expo Go kept its first `--no-dev` bundle, so later code changes never showed. The launcher now removes that cached file. `-CpuPercent 0` on a fresh emulator no longer stops with an error.
- Checked in Expo Go with fictional records: setup, expenses, income, quick add and Undo, bills, a limit with the 90% warning, transfer, Activity, Duplicate, alkansya, thread, month wrap, both themes, dark and 1.3× text.
- Still open then: an installed APK, and backup, restore and reset by hand. See the entry above.

---

## 2026-12-30 — Emulator commands cap the CPU (3.1.0)

- `npm run emulator` limits the emulator to 12% of the PC's CPU, to test Bulsa under CPU pressure. `npm run emulator:cpu` changes the cap while the emulator runs.
- The emulator now holds its own limit. Before this fix, stopping the launcher and starting it again added a second limit on top of the first, so 12% became about 1.5% and could not be removed.
- The launcher runs Expo offline with production JavaScript and refuses to start beside a different emulator. `npm run emulator:close` closes the emulator and Expo without asking.
- Checked with a busy test process in place of the emulator: 12% at launch, 12% after the launcher stopped, 12% after a second launch, and no limit after `0`.
- Starting again while the emulator window is minimized used to shrink it to 216 × 239 and lose the space for its toolbar. The launcher now restores the window before it measures it.
- Also checked on Bulsa_API_36 (Android 11, 720 × 1600, 2 GB of RAM) with the Android CPU busy: 12.2% at launch, 34.4% after `0`, 11.0% after restoring the cap, and 12.7% after a second launch. Bulsa opened both times. Starting again from a minimized window gave the same size and position as the first launch. The close command stopped the emulator and Expo.

---

## 2026-12-30 — 3.1.0 documents match the published 3.0.0 (3.1.0)

- Why: 3.1.0 still said that 3.0.0 has no public APK, and three documents conflicted with `main`. `main` is now joined into `release/3.1.0`. It brought documents only, so merging 3.1.0 later has no conflicts.
- Checked README, features, user guide, privacy policy, release notes, architecture, data model and contributing against the code. Corrected: the thread button is **Spent nothing today**, not No-spend day; database 18 and backup format 10 in every place; the shortcuts module in the folder list; the newer settings in the list of what `bulsa-settings.db` holds; how `npm test` runs; and that "3 days at ₱0" shows only for people who earned it before.
- The privacy policy, in both places, names the daily amounts kept for the stars. Its date is now December 30, 2026, because its text differs from the policy in 3.0.0.

---

## 2026-12-30 — Finished days keep their star (3.1.0)

- Changing a bill or a limit used to recalculate every past day it covers, so stars that were already earned could disappear. The change now counts from that day on. Finished days keep the daily amount they had. This covers editing, skipping, moving, linking and paying a bill, and changing, replacing or deleting any spending limit. Changing or deleting the expense that paid a bill is covered too.
- A day's own records still count. An expense added late, changed or deleted can take or give a star. A first limit still counts for the days before it.
- Database 18 adds `day_amounts`, and backups are now version 10. Older databases and backups open with the table empty. Stars changed by edits made before this update are not restored, because the old amounts were never saved.
- Added `checks/day-amounts.cjs`: 12 kinds of change, payments changed later, late expenses, repeated changes, a failed write, backup, full reset, and 10 years of records. All 109 checks, lint and type checking passed. Changing a limit over 3,652 finished days with 10,000 records took 27 ms in Node. No APK was built.

---

## 2026-12-30 — 3.0.0 published

- Why: the owner opened build 25 on their phone and asked to publish it.
- The [GitHub release](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v3.0.0) has the APK and its notes. `main` now holds 3.0.0, and the README, features page and release notes link to the release.
- Known: three small visual bugs, fixed in 3.1.0.

---

## 2026-12-26 — Bill payments and first due dates (3.1.0)

- Record Payment keeps the category saved with the bill even after removal from the picker. Link validation stays in place.
- Upcoming includes a new bill whose first payment falls next month. Outside the payment window, tapping it opens Edit Bill. Changing the first due day can bring the payment into this month. Deleting a bill now keeps its form mounted until it can return to Bills.
- Both cases failed before the changes. Web checks at 340 × 720 and 390 × 844 verified Travel after saving and reopening, plus editing, canceling deletion and deleting a future bill. The December total remained ₱1,500.55 with a ₱234.56 bill scheduled for January.
- All 108 checks, lint and TypeScript passed. For 1,302 schedule comparisons, totals, reminders, completed and overdue rows matched. Past star calculations remain unchanged. Android verification remains open. No APK was built.

---

## 2026-12-26 — Bill totals, last supported month and Duplicate (3.1.0)

- Bills keeps every centavo when several valid bills exceed the safe range for a JavaScript number. The total fits the card using the actual screen padding. Individual amounts and storage limits stay unchanged.
- Bill lookups and daily budget calculations stop after December 9999, including skipped bills. A restored monthly limit, expense and bill now return ₱30.93 in the boundary test.
- Duplicate keeps retired categories and full saved notes. Links still reject unknown categories and notes longer than 500 characters.
- All 108 checks, lint and type checking passed. Four web theme and appearance combinations showed ₱90,071,992,548,910.46. Two SQLite upgrade trials preserved all 17 legacy tables. Comparisons matched across 16,560 ordinary bill totals and 15,552 filtered Activity results.
- Android rendering, native upgrades and device performance remain unverified. No APK was built.

---

## 2026-12-26 — Activity opening and search (3.1.0)

- Activity indexes saved order by record type and original ID. It formats transfer and balance change times once and collects filter choices only when Filters opens.
- Plain search can narrow the last nonempty matches on the same list. A typo that finds nothing leaves the last useful matches in place. Combined filters still run against their own scope.
- In 51 paired Node trials with 10,000 transactions, median list preparation fell from 89.39 to 77.75 ms. First search fell from 12.80 to 11.74 ms. Extending j to jeepney took 0.99 ms in total, down from 14.37 ms. The first letter matched 10% of records.
- In ten paired web runs with 3,000 expenses, median Activity opening was 186 ms before and 176 ms after. First search was 184 and 173 ms. Clearing search was 135 and 138.5 ms. Both versions slowed in later runs. The preview JavaScript total fell by 14 bytes.
- All 46,656 filtered results matched the previous functions across three time zones. Six pairs of browser screenshots were byte identical. Added regression tests for combined filters, search changes, ledger replacement, overlapping IDs and the choices in Filters. All 108 checks, lint and type checking passed. Native Android timings, memory and keyboard behavior remain unmeasured.

## 2026-12-26 — Less repeated work in backups, Bills and Savings (3.1.0)

- Parsing and restoring each validate their own fresh snapshot once. Converting unassigned legacy entries to Cash still validates the changed records again. Files guaranteed to fit even at three bytes per UTF-16 unit skip the byte scan. Larger files still use the exact UTF-8 count.
- Bills checks the due date directly and calculates the reminder cutoff once. Open and finished savings goals share one set of checked totals.
- In three paired Node rounds of nine timed calls, the middle round medians for a 10,000-transaction backup went from 158.2 to 94.8 ms for serialization and 259.9 to 98.8 ms for parsing. Savings lists with 10,000 contributions went from 1.28 to 0.86 ms. The 100-bill summary went from 2.18 to 1.59 ms.
- All 108 checks, lint and type checking passed. The 10 MiB boundary and one extra byte are covered. Compared with 95afc37, 384 bill cases, 36 savings cases and 88 backup mutations matched. The 10,000-transaction backup was byte identical.
- The web preview JavaScript was 23 bytes smaller. Overview, Budgets, Bills and New goal screenshots matched. Fresh Activity preparation and first search still need native profiling. Phone timings, native file operations and APK size remain unverified.

## 2026-12-26 — Faster budget history, ledger reads and month filters (3.1.0)

- Daily budget history recalculated the same bill amounts for each date. A single snapshot now keeps the last total within the same spending window and active bill dates. New or deleted bills still change the amount on the correct day.
- The ledger reader constructs and validates each transaction in a single pass. Activity filters out whole days outside the chosen month and reuses unchanged sections.
- With 10,000 records on Windows, the median time to calculate 730 days with 25 bills fell from 47.4 to 3.3 ms. A month filter fell from 0.128 to 0.011 ms. In three rounds of seven Node SQLite runs, the middle read time fell from 36.3 to 29.6 ms and the middle save time from 41.4 to 33.2 ms.
- All 108 checks, lint and type checking passed. Added coverage for date boundaries in both directions and combined filters. A separate comparison found all 16,560 bill totals matched the prior implementation.
- The web preview with 3,000 expenses and 25 bills added 550 bytes of JavaScript. Browser tap results varied by screen. Android startup, frame timing and APK size remain unmeasured.

## 2026-12-25 — Bulsa 3.1.0 (Android build 26, not published)

- Bills and early warnings help people plan payments and spot low balances. A bill can link to a recorded expense without charging the wallet again.
- Activity adds Calendar, Compare and Duplicate. Android shortcuts start expense and income forms. Budgets holds Until sahod and Alkansya. Overview has switches for upcoming bills and the thread.
- Database version 17 adds bills, monthly payment records, low wallet amounts and a ninth patch. Backup format 9 keeps support for importing versions 1 through 8. Updated the guides, release notes and both copies of the privacy policy.
- Read-only database jobs skip two change-count queries each. Writes still check for changes. Activity builds the full list of selectable IDs only when needed. Denim savings progress now uses the theme's blue.
- All 108 checks, lint and type checking passed. A regression check confirmed zero change-count queries across two reads, down from four. The timed web export grew by 122 bytes of JavaScript after the two performance changes.
- Five paired browser runs with 3,000 expenses gave 3.0.0 and 3.1.0 medians of 469 and 327 ms for Activity, 612 and 602 ms for Add Expense, and 4,237 and 5,265 ms for fresh startup including database setup. Timing varied across runs.
- Still open for this review are the startup difference, narrow date buttons, comparison with the original drawings, Android shortcuts with App Lock, upgrades from builds 24 and 25, and device timings.

## 2026-12-25 — 3.0.0 prepared for release

- Why: the owner asked to prepare the release and to check code, documents and secrets first. Nothing is published yet.
- **Credits** now list `react-native-view-shot`, which makes the month wrap picture. The Android library list was made again from the 3.0.0 build: the same 241 libraries, with five newer version numbers.
- **Privacy Policy** has the date of its last change, December 25, 2026. The words did not change.
- **Android build 25**, so that this APK is not mixed up with test build 24. No feature changed.
- **Documents:** the user guide and architecture still named backup version 7. It is 8. The user guide lists what a backup now holds.
- Checks: all 105 checks, lint and types. A secret scan of the files, the whole Git history, the Android bundle and the logs of the GitHub builds found nothing.
- `npm audit` lists `css-select`, `css-what` and `domutils` (needed by `react-native-svg`) and `semver`. The first three are not in the Android bundle. `semver` only reads Bulsa's own library versions.
- Still open: a real phone, App Lock turned on, and saving and restoring a backup in the APK.

---

## 2026-12-25 — 2.2.0 published

- Why: the owner asked to publish the 2.2.0 APK and to bring its documents up to date.
- The [GitHub release](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.2.0) has the APK and its notes. The README, features page and release notes no longer say that 2.2.0 has no APK.

---

## 2026-12-25 — APKs built on GitHub, and two faults that only an APK shows

- Why: the owner asked for the 2.2.0 and 3.0.0 APKs without using Expo builds.
- **Build.** `.github/workflows/apk.yml` on the branch `github-apk-build` builds the commit named in the file, signs it with the Bulsa key and refuses any other key. The key is the repository secret `BULSA_SIGNING`.
- **Fonts.** The APK build also runs the app's routes on the computer, where `loadAsync` throws at once. The three early font loads are `async` now, so the build finishes.
- **Start-up crash.** While the app starts, Expo sends the foreground event from the JavaScript thread. `bulsa-privacy` changed the window there, and Android closed the app. It now changes the window on the main thread. Expo Go does not load the modules in `modules/`, so open the real APK before giving it to anyone.
- Both fixes are in 3.0.0 and, for 2.2.0, on the branch `fix-apk-build`.
- Checks on the emulator, each APK installed over the older one: 5 of 5 cold starts, records and totals kept, custom emojis and icons shown, saving an expense. In 3.0.0 also both looks in light mode, quick add with Undo, and Share Picture.
- Still open: a real phone, dark mode in the APK, App Lock turned on, saving and restoring a backup, and a first install.

---

## 2026-12-25 — Smoke test of 3.0.0, a faster app and Denim in blue

- Why: the owner asked for a smoke test, more speed, and no brown buttons in Denim.
- **Denim is blue.** Main buttons, chosen rows, progress bars, chosen categories, the Adjust button and the floating messages are denim blue in light and dark. Orange stays for the thread, rivets and the icons on the pocket. Stitched leather looks the same.
- **Saving.** The closing slide starts first, and Overview is drawn again one frame later (`afterClosing`). Slides take 0.2 s instead of 0.45 s.
- **Less redrawing.** A saved setting redraws only the parts that show settings (`useBulsaLook` for colors alone). Activity keeps the rows of unchanged records.
- **Long histories.** Totals use plain numbers while they are exact (`src/lib/exact-sum.ts`), and a date that was checked once is not checked again.
- **Storage.** `bulsa.db` uses write-ahead logging, so a save waits for the phone's storage once. Copy `bulsa.db-wal` together with `bulsa.db` when you copy the file by hand.
- **Crash screen** uses the colors that were last on screen (`lastLook`).
- **Wallets** keeps names such as GCash whole in large text. **Set balance** moves under the name when both do not fit.

Times on the emulator in Expo Go, with the app code served minified and without development mode (`--no-dev --minify`), in ms. Each is the middle of 3 runs before and 5 runs now:

| Step | 6 records, before | 6 records, now | 2,000 records, before | 2,000 records, now |
|---|---|---|---|---|
| Open Add Expense | 505 | 335 | 351 | 340 |
| Back from Add Expense | 388 | 271 | 368 | 305 |
| Open Savings | 590 | 339 | 499 | 400 |
| Back from Savings | 302 | 270 | 372 | 305 |
| Confirm Expense | 845 | 574 | 884 | 682 |

- Checks: typecheck, lint and every file in `checks/`. On the Windows PC, `privacy.cjs` alone fails, because of its line endings; the other 104 pass. A web harness opened 39 screens and forms in Denim, light and dark, and looked for brown fills: only the gold coins and the red Delete buttons were found. The smoke test on the emulator covered all four looks, with no crash and no wrong total.
- **Going back in Expo Go.** The closing screen's content disappears one to four frames before the slide (0.02 to 0.07 s), so an empty page shows for a moment. A fade in place of the slide made it longer and was not kept. The installed APK did not show it: Settings and Savings, recorded once each, kept their content through the whole slide.
- Also open: a real phone, and App Lock locking (the emulator has no PIN). The installed APK was tested later, see the entry above.
- **Docs:** the user guide now lists What's New in Settings, and the architecture guide lists the files behind each daily feature.

---

## 2026-12-25 — Bulsa 3.0.0: the new design and the daily features (parts 3 to 13)

- Why: the owner approved the drawings of every screen and asked for them 1 to 1, working, fast and with good transitions.
- **Design:** every screen uses the leather or denim look: pocket, stitches, solid icon tiles, thin icon strokes, soft shadows and one spacing scale.
- **New screens:** `/thread`, `/payday`, `/payday-setup`, `/month-wrap`, `/patches`, `/quick-adds`, `/whats-new`. Savings has the alkansya and the 52-week ipon.
- **Overview and Wallets:** Total Budget pocket with hidden amounts, bills that move after a saved record, quick add, thread and shortcuts. No bar chart, as decided earlier.
- **Without a review, with Undo for 5 seconds:** quick add, alkansya coins and ipon weeks. See decisions.
- **Data:** database version 16 and backup version 8. Old records do not change. Reset Selected Data keeps chips and patches.
- **New package:** `react-native-view-shot` for Share Picture (native code, so an installed app needs a new build).
- **Version:** 3.0.0, Android build 24.
- Differences from the drawings: a darker Banig gold for readable text; the amount per day follows the rule in the plan, where a drawing showed a sample number; Back, month arrows and deletes that the drawings leave out.
- `npm test` now runs every file in `checks/` by itself, 4 at a time.
- Checks: all 105 pass, with typecheck and lint. The joined app was tapped through in a web harness with a real SQLite database. Text, boxes and icons of the drawn screens were measured against the drawings at 390 px in all four looks.
- Still open: a real phone.

---

## 2026-12-25 — Two looks, their fonts and the theme picker (3.0.0, part 2)

- Why: Bulsa 3.0.0 has two looks, Stitched leather (the default) and Denim pocket, each in light and dark.
- **Settings** has a **Theme** section in place of Appearance: two cards with a small preview of each look, then Light, Dark and System. The choice applies on Save Settings and counts for the discard question.
- The look is saved as `themeStyle` in the settings. Older settings get Stitched leather, and an unknown value falls back to it alone. The settings database version did not change.
- Titles, section headings and money of 20 px or more use the look's own font: Familjen Grotesk (Stitched) or Bitter (Denim). All other text keeps the phone's font. If the fonts cannot load, the phone's bold font shows.
- Main buttons use the look's `primary` color, so Denim's are denim blue. In Denim, orange is only for sewn things: thread, rivets and the icons on the pocket. Four fixed colors that ignored the look now follow it or are neutral.
- The splash backgrounds match Stitched leather (`#F3EADD`, dark `#170E0A`). The icon and version numbers did not change.
- New packages: `react-native-svg` (native code, so an installed app needs a new build), `@expo-google-fonts/familjen-grotesk` and `@expo-google-fonts/bitter`. The two font files add about 250 KB.
- The native Android licence list did not change: the Android libraries `react-native-svg` asks for were already in it. It was not regenerated from a new Gradle report.
- Checks: `appearance`, `theme-ui` and `wallets-clarity-ui` cover all four color sets, with label contrast of at least 4.5:1. New cases in `preferences`, `theme-lifecycle`, `settings-ui` and `upgrade-preservation`.
- Looked at in a web preview: Settings in Stitched light and dark and Denim dark, Overview in Denim light and dark and Stitched dark, and Add Expense in Denim dark, at 411 px. Settings also at 360 px (two cards) and 320 px (stacked cards).
- Still open: a phone or emulator test of the four looks, and large phone text. The leather and denim pocket, stitches, shadows and grain on the screens come in part 3.

---

## 2026-12-25 — Instant updates after a save (3.0.0, part 1)

- Why: Bulsa 3.0.0 should feel instant. Before, a new total waited for a full re-read of all records.
- Adding, editing, deleting and Undo of an income or expense now show the new records as soon as the save is committed. A read then checks them against the database when the app is idle. The database stays the truth. A failed save shows nothing new.
- The entry form and the record screen keep the figures they showed while they close, so a review never counts an entry twice.
- No screen, version number, database version or dependency changed.
- Checks: new `instant-updates` and `speed-baseline` (prints times for 1,000 and 10,000 records), and new cases in `transfer-setup-ui` and `money-screens-ui`.
- Still open: a phone or emulator test. Deleting several records at once, transfers and balance changes still re-read first.

---

## 2026-12-24 — Documentation brought up to date

- Why: the owner asked for it. Several docs still described older versions. No app code changed.
- **Release notes** list 2.2.0 (Android build 23), with the features and fixes since 2.1.5. No APK is published yet.
- **User guide**: first setup, where a save returns to, Undo in select mode, the Spending card, monthly limits and going back to an older version.
- **Features**: the Budgets section described the 1.2.5 layout. It now matches the app.
- **README, security, contributing, architecture, data model, decisions, credits and emulator guide**: App Lock, emojis, local Android modules, saved settings and library counts.
- Checks: each changed statement was compared with the source. The app was not run.

---

## 2026-12-24 — Layout fixes from the emulator test

- Why: an emulator test of the full review found one failed layout check and two results that were easy to miss.
- **Activity** puts the amount above the text when large text leaves no room beside it, so words such as "Transfer" stay whole. Select mode does the same on phones narrower than 340 dp. Normal text on common phones looks as before.
- **Backup and Restore** scrolls to a new message or error, so a damaged-file message is never half hidden.
- **Category limits** scrolls to the add form when it opens, and to its **Limit** box once a category is picked.
- Checks: new cases in `responsive`, `recovery-ui` and `category-ui`. Activity was measured in a browser at 320, 360 and 411 px with text enlarged up to 2 times.
- Still open: the Backup scroll was not seen on a phone or emulator, because the web preview has no restore.

---

## 2026-12-24 — Full review: correctness fixes, faster saves and Activity

- Why: the owner asked for a full review so Bulsa feels fast, light and polished. No screen was redesigned, and no schema or backup version changed.
- **Large amounts.** Transfer, Adjust Balance, Edit Total Budget and a spending limit with a long range no longer crash when a typed or summed amount passes the largest amount Bulsa supports (about ₱90 trillion).
- **Spending limits.** Renaming a category while its limit is open keeps the limit on Save. A limit that replaces another one with the same timeline shows its real start date. Category Limits no longer shows ₱0.00 spent when spending could not be read.
- **Settings.** One unreadable saved setting falls back to its default instead of blocking all of them. An unreadable App Lock setting counts as on.
- **App Lock.** Changing App Lock asks once, not twice. The restore review waits until the lock is gone. A popup is its own Android window, so it could open above the lock before.
- **Dates.** Activity, date buttons and month names follow midnight and the new year while Bulsa is open. A date in another year shows its year.
- **Smaller fixes.** Restore says plainly when a file is damaged. A failed **Remind Me in a Week** shows an error. Balances that can be negative open a number keyboard with a minus sign (`numeric`). The earlier type, `numbers-and-punctuation`, is for iPhone only, so Android showed the letter keyboard. Back on the savings correction review keeps what you typed. Screen titles are marked as headings for screen readers, and small buttons have a 48 dp touch area.
- **Speed.** A save reads the ledger once instead of two or three times. Restore inserts records in batches. Activity remembers its search text and redraws only the rows that changed. The New Category form no longer redraws every chip for each letter. Credits draws 40 rows at a time. See the pull request for the measurements.
- **Restore safety copies** (owner's decision). After a restore that worked, Bulsa keeps the newest 3 readable copies and deletes older ones. A failed restore deletes nothing. The privacy policy, the restore review and the Recovery Copy card say so.
- **Replacing a limit** (owner's decision). A new recurring limit that starts the same day as a saved one deletes it. Bulsa now asks first and names the old limit. Storage refuses the save if the saved limits changed after the question.
- **Removing a category limit** (owner's decision) still acts at once, and now shows **Undo**. Undo lasts until it is dismissed or the screen closes.
- Checks: new `data-speed`, `money-screens-ui` and `savings-correction-popup-ui`, and new cases in many others. `wallet-storage` now expects 5 ledger reads, not 10.
- Still open: a real phone, large phone text, and start time and APK size on a release build.

---

## 2026-12-24 — Keyboard emojis for categories

- Why: the owner wanted people to use emojis from their own keyboard, matched to the Bulsa design, instead of a list of ready-made icons.
- **New and Edit category** have an **Emoji** box in place of the 20 icons. Letters are refused with a short message. A new emoji replaces the old one.
- Emojis are drawn in one color with Google's Noto Emoji font, so they follow Light and Dark like the other icons. The font is inside the app, needs no internet, and adds about 0.9 MB. It has a drawing for all 1,914 emojis checked. A newer emoji shows as the phone draws it.
- Categories saved with an earlier ready-made icon keep it. Preset categories keep their fixed icons.
- Data: `custom_choices.icon` now also holds an emoji. No schema or backup version change. Older versions of Bulsa refuse a backup that has an emoji.
- Checks: `category-icons` and `category-picker-ui` cover the emoji rules, typing, earlier icons and backups. The screens were viewed in a browser in Light and Dark.
- Still open: a real phone, and large phone text.

---

## 2026-12-24 — Code review fixes: backups, App Lock, monthly limit, wallet names

- Why: a code review of `main` and an emulator test of App Lock found these. The owner approved the fixes.
- **Backups.** Saving over an older, longer file could leave that file's end behind, so Restore refused it. The file is now cleared first, then read back. Bulsa counts a backup only when the file matches.
- **App Lock.** Records are covered as soon as Bulsa leaves the front, so no balance shows on return. The recent-apps preview is blank while App Lock is on. The same Android flag blocks screenshots. It is set by the new local module `modules/bulsa-privacy`, which needs no permission. `expo-screen-capture` was not used, because it adds photo and screenshot-detection permissions.
- App Lock can be turned off after the phone's screen lock is removed. Bulsa already opened without asking in that case.
- **Monthly limit.** A limit carries into a new month even if that month was looked at early, and after months when Bulsa was not opened. A deleted limit stays deleted. Budgets moves to the new month while open, unless you chose another month.
- **Rename Wallet** shows every error inside the popup. Cash has no rename button.
- **Removing a renamed category** is refused while it has a limit. Before, spending under its old name stopped counting toward that limit.
- Checks: new `checks/app-lock-ui.cjs` and `checks/wallet-rename-ui.cjs`, and new cases in seven others.
- Still open: a new APK. Expo Go cannot load the new module, so the blank preview needs an installed build. The backup fix was not tried on a phone.

---

## 2026-12-24 — Backup reminder, commas, feedback and App Lock

- Why: the owner chose these four small features after the full check.
- **Backup reminder** on Overview. A saved backup file resets it for 30 days. A share only delays it for 7 days, because Android does not report if the share finished. Dates that a moved-back phone clock leaves in the future are ignored.
- **Commas**: amounts accept thousands commas in the right places. `1,5` is still refused, so a decimal comma is never guessed.
- **Send Feedback** opens a new GitHub issue. The app itself still sends nothing.
- **App Lock** uses `expo-local-authentication`, so Bulsa stores no password. It adds the `USE_BIOMETRIC` and `USE_FINGERPRINT` permissions. The lock is a Modal, so it also covers open popups and keeps typed text. It opens without asking if the phone has no screen lock left, so the owner is never locked out.
- The two new native entries in `licenses.json` were added by hand. The next run of `scripts/generate-native-licenses.cjs` replaces them.
- Still open: App Lock and the reminder on a real phone. The recent-apps preview is not hidden.

---

## 2026-12-24 — Google Play preparation

- Why: Google Play needs a privacy policy at a public address and inside the app. A full check of the app also found three rough edges.
- **Privacy Policy** in Settings, with the same text in `PRIVACY.md`. The text lives in `src/constants/privacy.ts`, and `checks/privacy.cjs` fails if the two differ.
- Add Expense says **Not enough money in this wallet** when you tap Review. Before, Review showed a negative balance and only Confirm refused it. An old save error no longer shows on the next review.
- A crash while drawing a screen shows **Something Went Wrong** with **Try Again**, instead of closing the app.
- A bad link into the app shows **Page Not Found**. The router's developer sitemap is off.
- Checks: all check scripts, lint, types and a browser preview. Still open: a real phone, and a release build.

---

## 2026-12-24 — Spending chart removed from Overview

- Why: the owner tried the chart and it does not fit what they want.
- Week, Month and Year on Overview no longer show the spending chart. The rest of the 2026-12-22 visual update stays.
- The chart's component, its calculation and its check are removed. The checks for the percentage labels moved to `checks/money.cjs`.

---

## 2026-12-22 — Clearer, more interactive main screens

- Why: after the system audit the owner asked for better visuals: clearer and interactive, not distracting, and still the Bulsa design. Colors, card shapes, icons and wording style are unchanged.
- Overview: Week, Month and Year show a **spending chart** of days, weeks or months. It opens on the highest column. Tapping a column shows its dates and amount, and **Open day / week / month** opens it. A day, or a period with no spending, has no chart. The income and expense cards put the amount on its own full-width line, and zero has no plus or minus sign. The month pill drops the current year so **Budgets** stays beside it.
- Spending bars (Overview, Budgets, category limits) show the share used, such as 87%. It rounds down, so it never says 100% early. The Budgets month line leads with what is left.
- Activity: tapping a category in the Spending card lists only its records for that month; tapping it again undoes that. The filter chips moved below the card, next to the list, so the tapped row does not move. Each category shows its share, all bars have the same full width so their lengths compare, and only the five largest show when there are more than six. Each day header shows what was spent. Rows show the time without "Saved at"; the spoken label and the record page keep it.
- Wallets: **Set balance** stays on the wallet's line when it fits.
- Motion: the segment highlight slides, bars move to their new value (220 ms), wide buttons press in slightly, and the saved message fades. Nothing moves when a screen opens, and Reduce Motion turns the movement off. The moving parts are in `src/components/motion-views.tsx`.
- Checked: all check scripts (new: `checks/spending-trend-ui.cjs`), lint and TypeScript. Looked at in the web preview with sample data at 390 px and 320 px wide, Light at both and Dark at 390 px.
- Still open: a look on a real phone, including large text, because the web preview does not follow the phone font setting.

---

## 2026-12-22 — Audit fixes: limits, backups, Android build and cleanup

### Why

A full audit of 2.1.5 found seven errors. The owner asked for all fixes and suggestions.

### Changes

- **Recurring limits never overlap.** Saving a limit after the phone's date moved back used to store two overlapping limits. Backup and restore then failed. `src/storage/spending-limits.ts` now starts the new limit no earlier than the newest saved one. Schema 15 repairs overlaps already saved.
- **A renamed category keeps its limit.** Schema 15 adds `custom_choices.previousNames`. Current and future limits follow the rename, and spending saved under an old name still counts. Old records are not rewritten. Backup format 7 carries the names; formats 1 to 6 still restore.
- **Category names are trimmed** when added or renamed.
- **Restore review** counts spending limits.
- **Android build.** `allowBackup` is false. `SYSTEM_ALERT_WINDOW` and the two external storage permissions are blocked. `app.config.js` limits APKs to ARM. The `emulator` profile in `eas.json` still builds every architecture. New dev dependency: `expo-build-properties`.
- **Cleanup.** Removed the unused Expo template files, `manage-row.tsx` and the `reset-project` script, which would have moved or deleted the app's source.
- **Checks.** New `checks/limit-safety.cjs`. `npm run lint` now covers `checks/` and `scripts/`. `npm run typecheck` works in a fresh clone. GitHub Actions runs tests, lint and types on every pull request.
- **Docs.** Schema and backup versions, release notes for 2.1.2 to 2.1.5, and the privacy wording are up to date.

### Checked

- `npm test`, `npm run lint` and `npm run typecheck` pass. Expo Doctor passed 18 of 20 checks; the other two could not reach Expo's servers from the build machine.
- `npx expo prebuild` in a temporary copy wrote `allowBackup="false"`, the three permission removals and `arm64-v8a,armeabi-v7a`. With `BULSA_ALL_ARCHS=1` it wrote all four architectures.

### Still open

- No APK was built, so the new size is not measured. Build one, install it over a phone that has data, and check the update, a backup and a restore.

---

## 2026-12-19 — Premium sound theme

- Why: the owner tested Android build 21 and said the sounds felt like a game. Every cue was a pitched sine beep, open, close and Undo were two-note melodies, and success was a rising two-note jingle.
- What changed: `scripts/generate-sounds.cjs` now builds the 12 cues from seeded, filtered noise ticks with small damped tone bodies. Controls are short, mostly unpitched ticks of 14 to 80 ms with no melody. Success is one soft struck chime (G5 and D6 together, 420 ms). Error is two low, muted knocks (190 ms). File names, the WAV format and when each cue plays are unchanged.
- `src/services/feedback.ts`: each cue's lock duration now matches its new file length. `checks/feedback.cjs` waits 450 ms instead of 320 ms after a success, past the longer chime. The outcome rule itself is unchanged.
- `node scripts/generate-sounds.cjs --check` now also verifies that every file ends on silence and that typing < controls < outcomes in loudest-10 ms RMS (typing 0.047, controls 0.055–0.122, success 0.144, error 0.150).
- Size: the 12 WAV files went from 60,288 to 46,772 bytes.
- Checked: full tests, Expo lint, TypeScript and the WAV check passed. All 24 old and new files decoded in a browser with the expected lengths. Not checked yet: the owner's listening test, and playback on a phone or in a new APK.
- Sound style choice (owner request): Settings > Sound and Vibration now has **Refined** (default) and **Classic**. Classic plays the build 21 sounds, regenerated byte-identical into `assets/sounds/classic/` by the same script. The new `soundStyle` preference defaults to `refined`, so saved settings without it load as Refined with every other setting unchanged. Preview Sound plays the selected, unsaved style. Players are cached per style and cue. Assets grow by 60,288 bytes.
- Checked: new assertions in `checks/preferences.cjs` (default, Classic persists after restart, invalid style rejected), `checks/settings-ui.cjs` (draft until Save, saved and applied) and `checks/feedback.cjs` (Classic plays `classic/tap.wav`, a mutation using Refined for Classic fails it). On Android Expo Go, the Sound style control rendered, and the Classic preview delivered 992 frames, the original 45 ms typing cue.

---

## 2026-12-18 — Gradle advisory review

- The prior Android preview used Gradle 9.4.1, a version listed in [GHSA-586q-8676-p43g](https://github.com/gradle/gradle/security/advisories/GHSA-586q-8676-p43g). The build still completed. The advisory applies to builds using precompiled Kotlin DSL script plugins.
- The generated Android project had no `buildSrc`. The included Expo and React Native plugin builds inspected contained ordinary Gradle build scripts. No `kotlin-dsl` plugin application or precompiled script plugin was found in those builds. Build 21’s EAS logs showed Gradle 9.4.1 and no precompiled script accessor tasks.
- An isolated wrapper test downloaded and ran the checksum-verified Gradle 9.9.4 distribution. Project configuration then failed compiling the Expo and React Native settings plugins because the Gradle Kotlin metadata was newer than their compiler supports. Removed the test override so the branch retains Expo's generated wrapper. Recheck when Expo ships a compatible patched toolchain. A refreshed native dependency report and signed preview remain open.

---

## 2026-12-18 — Expo SDK 58 package alignment

- Verified a local fix for the four packages flagged by Expo Doctor with SDK 58 using `expo install --fix`: `@expo/ui` 58.2.0, `expo` 58.1.4, `expo-router` 58.1.1 and `react-native-worklets` 0.13.3. The dependency, lockfile and in-app notice updates are still local. The JavaScript notices were regenerated from an Android source map.
- Expo Doctor passed all 20 checks. The dependency check, full tests, Expo lint, TypeScript, Android export and credits check passed. On Android Expo Go, Settings opened and the sound preview produced an audio track.
- The isolated native prebuild stalled before producing a Gradle dependency report. The previous native licence list remains in place. A new signed APK and native licence verification remain open.

---

## 2026-12-18 — Feedback coverage and Android verification

- Reviewed 28 route files and 53 shared component files. Added cues for remaining app-owned press and switch controls, including Activity selection, transfer entry, calendars, wallet reordering, and screen reader reorder actions. Disabled controls, passive scrolling and cancelled drags stay quiet. The feedback service warms up to three commonly used players when JavaScript is idle and reuses them.
- Tests, Expo lint, TypeScript, WAV validation and an Android production-mode export passed. On the latest Expo Go code, opening Settings produced one 2,426-frame audio track and showed the Immersive profile.
- The published internal preview, 2.1.4 build 21, installed over build 20 on Bulsa_API_36. Balanced was selected on the onboarding path, and its preview logged a 1,433-frame audio track in Sound mode. Four swipes added no app audio events. No financial record was created.
- Android export against BT-002 merge d58780e grew from 4,837,803 to 4,851,166 bytes of Hermes bytecode (+13,363 bytes) and 1,025,581 to 1,060,643 bytes of exported assets (+35,062 bytes). These are export sizes.
- Emulator startup was noisy. Build 20 reported 3,904 / 1,475 / 1,253 ms. A first run of build 21 timed out, then a later repeat reported 3,076 / 1,942 / 1,294 ms. Single PSS snapshots were 115,089 KiB for build 20 and 118,168 KiB for build 21. Build 21 recorded 2 janky frames out of 146 during the scroll check. These samples are diagnostic. Comparable phone measurements and battery testing remain open.
- The broader eslint scan reported the same 17 errors and two warnings in tracked scripts and checks as the BT-002 baseline. The current scan also included ignored .expo output with 96 errors and one warning. The standard Expo lint passed.
- Build 21 predates this coverage follow-up. The new control wiring and preload need a new native preview for physical Android acceptance. Vibration remains the owner's follow-up.

---

## 2026-12-18 — Android preview 2.1.4

- Completed [EAS preview build 21](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/e9961d53-f85f-4c0a-b016-9952be387e4f) from interaction-feedback commit 181924f with the local 2.1.4 version bump. This preview packages the BT-003 interaction feedback changes for Android testing.
- Pre-build tests, Expo lint and TypeScript passed. The APK installed on Bulsa_API_36. Physical Android feedback checks remain open.

---

## 2026-12-18 — Interaction sounds and visual feedback

- Added original cues for shared buttons, tabs, selections, text edits, toggles, opening and closing controls, destructive actions and Undo. Saves and errors retain their existing outcome sounds. The selected profile controls cue playback, with separate Sounds and Vibration switches.
- Preview honors mute and ringer settings. Rapid edits skip a cue when another cue is active. A save or error can interrupt an interaction cue. Players load on demand and are reused. Ten new WAVs add 35,062 raw asset bytes. No new dependencies were added.
- Added a focus border to the shared amount input and animated the existing savings progress fill using the shared timing preset. Financial values and screen reader progress values still update immediately.
- WAV format and reproducibility, full automated tests, Expo lint and TypeScript passed. In Android Expo Go, Settings showed all three profiles, the Immersive preview and Add Expense typing each produced a 992-frame audio track, and disabling Sounds disabled Preview Sound. The expense draft was discarded without saving. Settings and Budgets opened successfully.
- Remaining: audit isolated controls, check audio balance and motion on devices, and compare release startup, response, scrolling, memory and battery against BT-002. Android ringer and user-led vibration acceptance need a physical device. Expo Go does not exercise the Android ringer module.

---

## 2026-12-18 — Sound profile settings

Settings can save Minimal, Balanced or Immersive. New installs use Balanced. Older settings with Sounds on resolve to Immersive. Older settings with Sounds off keep sound disabled and resolve to Balanced. The existing preferences record stores the selected profile without a schema change or an extra database read.

The full test suite, Expo lint and TypeScript checks passed. The tests cover legacy settings, muted users, reopening saved preferences and Settings saves. Expo Go rendering and Android device checks remain open. New sounds and profile-specific playback are still in development.

---

## 2026-12-16: Test build 2.1.3, Android build 20

### Status

- Version 2.1.3, `android.versionCode` 20 (commit `0292901`), chosen by the owner. It includes the ringer-aware Android sounds and the native Android licence list, which build 19 (2.1.2) lacks.
- Pre-build checks: `npm test`, `npx tsc --noEmit`, `npx expo lint` pass; `npx expo-doctor` 20/20.
- EAS `preview` build [0b8a5013](https://expo.dev/accounts/marvinmanasan/projects/BudgetTracker/builds/0b8a5013-1836-45d6-8858-0bafba248a32) started from `0292901`.

### Still open

- On 2026-12-18, the owner reported that the requested phone checks passed for ringer modes, background music and the Add Expense keyboard. The vibration toggle failed. The device model and exact vibration symptom are unconfirmed.
- Vibration follow-up moved to BT-003. On a physical Android phone, verify that saving an expense buzzes with Vibration on and stays quiet with Vibration off.

---

## 2026-12-16: Android sounds follow the ringer; native Android licence list

### Why

These are the last BT-002 items the assistant could do without a phone. The owner asked for all remaining tasks, a double-check and a commit.

### Changes

- **Ringer (commit `198ffb8`):**
  - New local module `modules/bulsa-sound` provides `BulsaSound.isRingerNormal()`, which reads `AudioManager.ringerMode` and needs no permission.
  - `src/services/feedback.ts` plays sounds on Android only when the ringer is on Sound. Vibrate and Silent stay quiet, while vibration still follows its own switch.
  - Expo Go has no such module, so it keeps the previous behaviour.
  - `checks/feedback.cjs` covers the silent ringer.
- **Native licence list:**
  - `scripts/generate-native-licenses.cjs` reads `./gradlew :app:dependencies --configuration releaseRuntimeClasspath`, then each library's Maven POM. It looks in Gradle's cache and in Expo's `node_modules/*/local-maven-repo`, following parent POMs. It also handles substitutions such as `react-native:+ -> react-android:0.88.2`.
  - Result: 239 libraries. 173 Apache-2.0, 57 MIT, 6 Glide (Apache-2.0, dual-licensed with BSD-2-Clause), 2 BSD-3-Clause (Device Year Class, Bolts 1.4.0) and 1 BSD-2-Clause (libavif, with bundled dav1d, libyuv, IJG and other notices).
  - The three BSD licence files were downloaded verbatim with curl from their source repositories (Bolts at tag 1.4.0) into `licenses/native/`. MD5 checksums match the downloads.
- **Credits screen:**
  - New "Android Libraries" section, collapsed by default (239 rows), and the three BSD licences with their source links under License Texts.
  - `scripts/generate-licenses.cjs` now keeps the native list when regenerating the JavaScript list.
  - `CREDITS.md` is updated with the steps.
- New `checks/credits.cjs`: every package and native library names a licence, and the app has its full text. expo-audio, expo-haptics, expo-asset and Media3 are credited.

### Checks

- `./gradlew :bulsa-sound:compileReleaseKotlin`: BUILD SUCCESSFUL. Autolinking lists `bulsa-sound` (1.0.0).
- The `android/` folder from `expo prebuild` was deleted afterwards. The `package.json` script edits that prebuild makes were reverted.
- `npm test` (with `credits`), `npx tsc --noEmit`, `npx expo lint`: pass. `npx expo-doctor`: 20/20.
- **Emulator, Credits screen:** the Android Libraries list expands (androidx… through org.jspecify), and the libavif licence shows in full with its source link.
- Android bundle: 4,778,246 → 4,837,739 bytes (+59,493, about 1.2%), mostly the licence texts.
- **Keyboard:** the emulator's Gboard shows only its floating bar while a hardware keyboard is reported, and changing that needs a cold boot (not allowed). Config reviewed: `windowSoftInputMode="adjustResize"`, edge-to-edge, and `KeyboardAvoidingView` (`height` on Android) in every screen and popup. Still a phone check.
- Orientation: the app is portrait-only (`app.json`), so no rotation test is needed.

### Still open

- Build 19 (EAS `f8787fff`, finished 00:18) does not include the ringer fix or the native list. A new build is needed for them.
- Phone checks: sounds with the ringer on Sound, Vibrate and Silent; vibration; music keeps playing; keyboard on Add Expense.

---

## 2026-12-15: BT-002 leftovers checked on the emulator (no code change needed)

### Checks (emulator, Expo Go, light)

- **Scroll position after a detail screen:** I scrolled Activity down, opened a Transfer Fee record and pressed Back. The list came back at the same position. Tab screens stay mounted under stacked screens, so this already worked.
- **Fresh install:**
  - Steps: real data backed up (device and PC, MD5 checksums), database files removed, app opened.
  - Onboarding shows "Where Do You Keep Your Money?" with Cash, GCash, GoTyme, MariBank, Maya, Add Another Wallet and Skip for Now.
  - After Skip, every empty screen offers a next step. Overview has "Start With Your Wallets" with Set Up Wallets. Wallets has "Set balance" on each wallet. Budgets has Set, New limit and Savings goals "Set a goal". Activity has "No records yet" with Add Expense.
  - The real files were restored afterwards, and their MD5 checksums matched the backup. adb root was turned off.
- **Layout jumps:** switching Budgets to January and February 2027, which had not been loaded yet, showed the final card at once, with no "Reading…" placeholder. Other data is preloaded behind the splash, so no loading shift was seen on the screens checked today.
- **Offline and bundled assets:**
  - No screen loads images, sounds or fonts from the internet. A search found no remote `uri`, `fetch` or asset URLs in `src`.
  - The app has no `expo-updates`, so no over-the-air downloads.
  - The APK carries the code, icons, sounds, the Material Symbols font and the licence texts. The owner asked about this after `expo-asset` was added.

### Still open

- The keyboard on Add Expense needs a phone check. The emulator shows only a floating keyboard bar.
- Phone test of build 19, and the native licence list before public release.

---

## 2026-12-15: Test build 2.1.2, Android build 19

### Changes

- Version 2.1.2, `android.versionCode` 19, so it installs over build 18 (2.1.1). The owner chose 2.1.2.
- `expo-asset` 58.0.21 (MIT) added as a direct dependency. Before the build, `npx expo-doctor` reported: "Missing peer dependency: expo-asset. Required by: expo-audio", with the warning that the app "may crash outside of Expo Go". After installing it: 20/20 checks pass. The package was already in the bundle and on the Credits list, at the same version.
- `npm test`, `npx tsc --noEmit` and `npx expo lint` pass.

### Still open

- The native Android licence list (see `CREDITS.md`) is still to do before a public release.
- Phone test of build 19.

---

## 2026-12-15: Fewer startup redraws; full-app review (branch `feat/performance-polish`)

### Changes

- `src/hooks/shared-store.ts`: a read now sends its result and "loading finished" in one notice instead of two.
  - Before, every first read redrew each subscribed screen twice.
  - A temporary log (removed) showed what changed on each Activity redraw. Startup redraws went from 6 to 4. The 3 redraws where nothing changed are gone. Each category list (expense, income) still causes one redraw.
  - `checks/shared-data.cjs` now checks that a first read, successful or failed, notifies once. The old code fails this.

### Full-app review (BT-002 phase 9, emulator, Expo Go, light)

- **Opened by deep link with no errors or warnings in the dev server:** Savings goals, Transfer, Adjust Balance, Backup and Restore, Reset Selected Data, New spending limit, Category limits, Monthly limit, Arrange Wallets, Add Wallet, Cash wallet details, Wallet Activity (filtered to Cash), Edit Total Budget, New goal and Record savings.
  - Category limits correctly asks for a monthly limit first.
  - `budget-period` without an ID shows "That spending plan is no longer available.", as intended.
- **Checked earlier today:** Overview, Wallets, Budgets, Activity, Add Expense, record details and delete, Settings and Credits, in light and dark. Also double-tap save and delete (one record), undo blocking, 2× text at 320 dp, and Settings save feedback.
- **App restart:** data was unchanged (Total ₱1,040.00, Cash ₱1,005.00, GoTyme ₱35.00).
- **Not run on the device:** onboarding, which needs an empty install (covered by `checks/settings-ui.cjs`), and saving transfers, adjustments, savings and backups (covered by the existing storage and UI checks). No real records were changed.
- `npm test`, `npx tsc --noEmit` and `npx expo lint` pass.

---

## 2026-12-15: Measured speed with large histories; faster Activity and startup (branch `feat/performance-polish`)

### Why

BT-002 phases 1 and 4: measure first, then fix only what the numbers show.

### How it was measured

- **Data:** the emulator's real data was backed up first, on the device (`/data/local/tmp/bulsa-backup`) and on the PC, with MD5 checksums. Two test databases were made from that copy, with 300 ("typical") and 10,000 ("large") fictional transactions. "Empty" is a fresh install. Afterwards the real files were put back, and their MD5 checksums matched the backup (`bulsa.db` 612fbc65…). Seeding needed `adb root` on the emulator, which was turned off at the end.
- **Instruments:** temporary timing logs, all marked `PERF-TEMP` and all removed afterwards. They timed startup, tab switches (tap to the new tab drawn), opening Settings, tab redraws and every database read or write. Frames came from `dumpsys gfxinfo` while scrolling Activity, and memory from `dumpsys meminfo`.
- **Limit:** a production bundle in Expo Go did not deliver any logs, through Metro, logcat or a file. So the timings are from **dev mode**, which is slower than the APK. Use them to compare before and after, not as phone speeds.

### Findings

1. **Activity's list was slow to build.** Every record called `toLocaleTimeString` twice, and each call builds a new date formatter. A Node test on the 10,000-record copy took 2,901 ms; with 300 records it took 110.6 ms. Earlier fictional benchmarks had no saved times, so they missed this.
2. **A write transaction at startup and on Budgets visits.** `ensureMonthlyLimit` opened a write transaction on every call, even when nothing changed: this month already had a limit, or there was none to copy. That showed up as 2 database writes per run.
3. Peso amounts used `toLocaleString('en-PH')` on each call, which also builds a formatter each time.
4. Activity redraws 5 times during startup while its data loads; the other tabs redraw 1–2 times. This happens behind the splash. Not changed.

### Changes

- `src/lib/activity.ts`: one shared `Intl.DateTimeFormat` (same options, same text), and each transaction's saved-time label is worked out once. The Node test went from 2,901 ms to 30 ms for 10,000 records, and from 110.6 ms to 2.8 ms for 300.
- `src/lib/money.ts`: one shared `Intl.NumberFormat('en-PH')` for peso digits, with the same output. Node: 8.3 → 4.4 ms per 10,000 calls (Node already caches some of this; a phone's Hermes engine may gain more, not measured).
- `src/storage/budgets.ts`: `ensureMonthlyLimit` now checks with a plain read first. It opens a write transaction only when the previous month's limit must be copied, and the write re-checks everything itself.
- New `checks/activity-speed.cjs`: 10,000 fictional records must build in under 1 s (now about 37 ms), with the same time text as `toLocaleTimeString`. `checks/budgets.cjs` now checks that no-change calls open no write transaction and that a real copy opens exactly one.

### Results (emulator, Expo Go dev mode, before → after)

| | Empty | 300 records | 10,000 records |
|---|---|---|---|
| Startup, JS start to data loaded | 2,496 → 2,961 ms | 6,065 → 3,739 ms | 14,539 → 6,089 ms |
| Activity, first visit | 191 → 120 ms | 900 → 289 ms | 1,733 → 439 ms |
| Other tab switches (range) | 55–369 → 43–144 ms | 70–548 → 52–198 ms | 67–617 → 70–208 ms |
| Database writes per run | 2 → 0 | 2 → 0 | 2 → 0 |
| Activity scroll: janky frames | no list | 16.8% → 13.8% | 30.3% → 11.8% |
| Activity scroll: 90th percentile frame | — | 57 → 48 ms | 81 → 46 ms |
| Memory (total PSS) | 399 → 387 MB | 547 → 508 MB | 557 → 603 MB |

- Startup gains only show with records. The empty run varies from run to run.
- Memory includes Expo Go itself and varies between runs. These numbers do not show a memory improvement, so none is claimed.
- Opening Settings varied between 110 and 1,350 ms, with no tab redraws or database reads during it. That is likely dev-mode garbage collection, so it was not chased.
- Android bundle: 4,776,912 → 4,778,246 bytes (+1,334).
- `npm test` (now with `activity-speed`), `npx tsc --noEmit` and `npx expo lint` pass.
- Real data after restore: Activity shows the same records and "Saved at 5:21 PM" times, and Overview shows ₱1,040.00.

### Still open

- Phone and release-build timing, which needs an APK build approved by the owner.
- The extra Activity redraws during startup.
- Memory on a phone.

---

## 2026-12-15: Dark mode, large text and save-safety checks; Settings save feedback (branch `feat/performance-polish`)

### Why

The user asked for a dark-mode check and left the next BT-002 phases to the assistant's judgement. They also confirmed that Codex made the tab icons and chose to keep them.

### Changes

- `src/components/settings-form.tsx`: a confirmed Settings save now gives success feedback, like other saves. It first applies the saved Sounds/Vibration choice (`setFeedbackSettings`), so turning Sounds off never plays one last tone. `checks/settings-ui.cjs` covers this: no feedback after a failed save; on success, the saved choice is applied first.
- `CREDITS.md` and the Credits screen: the tab icons are recorded as made for Bulsa by Codex and kept (owner's decision). The "open item" about their origin is closed.
- `docs/features.md` and `docs/user-guide.md`: Sound and Vibration, and Credits and Licenses, are described.

### Checks (emulator, Expo Go, `Bulsa_API_36`)

- **Dark mode:**
  - Settings shows the new Sound and Vibration rows, switches in accent colours, and the Credits row.
  - The Credits screen looks right in dark.
  - Overview, Wallets, Budgets and Activity look right, and the tan tab highlight keeps dark text readable.
  - The Delete confirmation popup looks right in dark.
- **2× text at 320 dp** (`font_scale 2.0`, `wm density 540`, both reset afterwards):
  - The tab bar switches to 2 columns, with the highlight intact.
  - The Sound and Vibration rows wrap with no clipped text. The rows get tall, because the icon and switch leave a narrow text column.
  - The Credits text wraps.
- **Duplicate saves (Phase 8):**
  - Two simultaneous taps on Confirm Expense (₱2 test) saved one record. The Food total was ₱2.00, and the delete preview showed ₱1,038.00 → ₱1,040.00.
  - Two simultaneous taps on Delete Record deleted once, with one undo notice.
  - Both test records (₱1 and ₱2) were deleted. The Total Budget is back to ₱1,040.00.
- **Undo safety:** with an undo still pending, the record page blocked a second delete with "Undo or dismiss the last delete first". This is existing, intended behaviour.
- **Scroll position:** Activity kept its scroll position after switching tabs and coming back.
- **Settings save feedback:** logcat showed `AudioTrack stop(20): called with 5954 frames delivered` (the success sound) and a 104 ms `TOUCH` vibration.
- The emulator was left in Light mode, with font scale 1.0 and density 420, as before.
- `npm test`, `npx tsc --noEmit` and `npx expo lint` all pass.

### Phase review (BT-002 phases 5, 7 and 8)

- **Reduce Motion:** already respected everywhere. The tab highlight uses `withTiming`, which defaults to `ReduceMotion.System` in Reanimated 4. The Reset step entrance sets `ReduceMotion.System`. Popups and the transfer picker turn off their fade when `useReducedMotion()` is on.
- **Already in place, checked in code and tests:**
  - Success appears only after a confirmed save (`showSavedMessage` runs after the awaited write).
  - Drafts are kept after a failed save (save-lifecycle, savings and category checks).
  - Irreversible actions need confirmation.
  - Undo covers deletions.
  - Duplicate saves are blocked by `useSaveAction` and the review step.
- **Not added, by decision:**
  - Pull-to-refresh: screens already re-read on focus when the data changed, and show Try Again on errors.
  - Loading skeletons: data is preloaded behind the splash, so loading is rarely visible.
  - See `docs/decisions.md`.

### Still open

- The Credits list covers the JavaScript bundle only. Native Android libraries (AndroidX, Kotlin, Media3) need a list from a release build before the next public APK. A native build needs the owner's approval.
- The keyboard check was inconclusive. The emulator showed only a floating keyboard bar, so check Add Expense with a full keyboard on a phone.
- Phone checks: hear the sounds, feel the vibration, and confirm music keeps playing.

---

## 2026-12-15: Sound and vibration, credits and licence audit (branch `feat/performance-polish`)

### Why

BT-002 phases 2 and 6. The user approved `expo-haptics` and `expo-audio` with original sounds, on one condition: every asset must be free, credited and legal.

### Licence audit

- Re-checked the 2026-11-12 audit against the current tree. Paid, cracked or copied commercial assets: none found.
- New packages: `expo-haptics` 58.0.8 and `expo-audio` 58.0.12. Both are MIT (npm registry), made by Expo and installed with `npx expo install` for SDK 58.
- Shipped JavaScript packages: 54 found in the real Android bundle's source map (51 MIT, 2 ISC, 1 MIT AND Apache-2.0). The Material Symbols font is Google's, under Apache-2.0.
- Unused Expo starter files (0BSD) are not imported, so they do not ship. They are listed in `CREDITS.md`.
- Tab icons: their origin is still unproven. They are simple, common shapes. A redraw is proposed in `CREDITS.md` and needs a design decision.
- Native Android libraries (AndroidX, Kotlin, Media3) are not in a JS source map. A full native list from a release build is still to do.

### Changes

- **Sounds:** `scripts/generate-sounds.cjs` makes `assets/sounds/success.wav` (two rising notes, 0.27 s, 11,952 bytes) and `error.wav` (two falling notes, 0.30 s, 13,274 bytes) from sine-wave math. No recordings or sound libraries are used.
- **`src/services/feedback.ts`** (new): `feedback('selection' | 'success' | 'error')`.
  - Android uses the system haptic patterns: Clock_Tick, Confirm and Reject. iOS uses selection and notification haptics.
  - Sounds play only for success and error, at volume 0.6.
  - The audio mode is `mixWithOthers`, so music keeps playing. It also sets `playsInSilentMode: false` and no background playback.
  - Fast repeats are skipped: sounds within 250 ms, vibration within 40 ms. Each sound has one player, restarted from the beginning, so a sound never overlaps itself.
  - Every failure is ignored, so the app keeps working on devices without vibration or audio.
- **Triggers:**
  - Success: `showSavedMessage()`, which runs only after a confirmed save.
  - Error: `useSaveAction` when a save fails.
  - Selection: a real tab change, or a new choice in `SegmentedControl`.
- **Settings:**
  - A "Sound and Vibration" section with **Sounds** and **Vibration** switches, both on by default. They save with Save Settings and count as unsaved changes.
  - `preferences.sounds` and `preferences.haptics` are stored in the settings JSON. Older saved settings get `true` for both.
  - Backups do not include preferences, so they are unchanged.
- **Permissions:** the `expo-audio` plugin is set to `microphonePermission: false`, `recordAudioAndroid: false` and `enableBackgroundPlayback: false`. Android therefore gets no `RECORD_AUDIO`, foreground-service or notification permissions. `MODIFY_AUDIO_SETTINGS` (from expo-audio) and `VIBRATE` (from expo-haptics) are normal permissions with no prompt.
- **Credits:**
  - `src/app/credits.tsx` (Settings → Credits and Licenses) shows "Made for Bulsa", every shipped package with its version, licence and copyright lines, and the full MIT, ISC and Apache-2.0 texts.
  - `scripts/generate-licenses.cjs` builds `src/constants/licenses.json` from the export's source map.
  - `CREDITS.md` is new, and the README links to it.

### Checks

- `npm test` passes. It now includes `checks/feedback.cjs`. Updated checks: `preferences`, `settings-ui`, `save-lifecycle`, `wallet-navigation` and `upgrade-preservation` (new defaults).
- `npx tsc --noEmit` and `npx expo lint` pass. Lint first flagged two straight apostrophes in JSX, which are fixed.
- Android JS bundle: 4,719,692 → 4,776,912 bytes (+57,220). Against the `b982ce5` base (4,716,657) that is +60,255, or +1.3%. Exported assets: 1,000,355 → 1,025,581 bytes (+25,226, mainly the two sounds).
  - APK size was not measured. `expo-audio` adds Media3 native code, so the APK will grow by more than the JS change.
- Emulator, Expo Go, light mode:
  - Settings shows the new section, both switches on, and the Credits row.
  - Credits lists the packages, and the MIT text expands as normal wrapped paragraphs. Before this fix, the hard line breaks were kept.
  - A ₱1 test expense showed "Expense saved to Cash." Logcat showed `ExoPlayerImpl: Init … AndroidXMedia3/1.9.1`, then `AudioTrack stop(18): called with 5954 frames delivered`. That is exactly the success sound's 0.27 s at 22,050 Hz.
  - `dumpsys vibrator_manager` showed a 138 ms effect with `usage: TOUCH` from Expo Go at the same moment.
  - The test record was then deleted, and the Total Budget went back to ₱1,040.00.

### Still open

- Not heard by a person. The sound and vibration were only confirmed through logs. Phone check: does music keep playing, does the Android ringer's silent mode mute the sound, and does the vibration feel light?
- Android does not mute these sounds in ringer silent mode. They follow the media volume. Respecting the ringer would need native code. The Sounds switch is the user's control.
- Android Confirm and Reject haptics need Android 11 (API 30) or newer. On older phones, saves give no vibration. Clock_Tick works on all supported versions.
- Not checked: dark mode, 2× font and 320 dp for the new Settings rows and the Credits screen.
- Tab icon origin, and the native library notice list (see `CREDITS.md`).

---

## 2026-12-15: Faster taps after navigation, tab press feedback, shared balances (branch `feat/performance-polish`)

### Why

- Every navigation started a fixed 700 ms lock. A tap on the next screen, or a quick reopen after Back, could be ignored.
- The custom tab bar gave no feedback while a finger was on a tab, and the selected highlight jumped.
- Each screen using the ledger worked out all wallet balances again for the same data.

### Changes

- `src/hooks/use-safe-router.ts`: the fixed 700 ms lock is gone. A tap claims a lock that frees as soon as the navigation state changes. A listener in `src/app/_layout.tsx` frees it. When a navigation changes nothing, a 400 ms fallback frees it. A screen that is no longer focused cannot navigate, so a second tap during a transition opens nothing. Back is never blocked.
- `src/components/bulsa-tabs.tsx`: each tab is a `TabButton`. It shows a pressed look on touch (scale 0.96, opacity 0.75, like other pressed buttons). Its selected highlight fades and grows in over 160 ms on the UI thread. Tab content still switches at once. Reanimated skips the animation when the system Reduce Motion setting is on.
- `src/constants/motion.ts` (new): shared motion timings, starting with the press look and the tab highlight.
- `src/hooks/use-ledger.ts`: balances are worked out once per shared ledger copy (WeakMap cache) and reused by every screen. A new copy, created only when the records change, gets new balances. So money figures cannot go stale.

### Checks

- `npm test` (with the new `checks/navigation-guard.cjs`; `checks/wallet-navigation.cjs` now renders the new `TabButton`), `npx tsc --noEmit`, `npx expo lint`: all pass.
- Android bundle (`expo export`, Hermes `.hbc`): 4,716,657 → 4,719,692 bytes (+3,035, +0.06%). The base was exported from a clean worktree of `b982ce5`.
- Desktop Node benchmark, fictional ledgers (3 wallets): `deriveBalances` takes 0.002 ms with 0 records, 0.046 ms with 300 and 0.24–0.63 ms with 10,000. It now runs once per ledger change instead of once per screen that uses the ledger (up to 17 screens use it; the 4 tabs are always mounted). Activity list build takes 0.46 ms with 300 records and 14.9 ms with 10,000. Search filtering takes 0.07 ms and 1.53 ms. Activity already builds its list once per change, so it was left unchanged. A phone will be slower than these desktop numbers.
- Emulator (Expo Go, `Bulsa_API_36`, light):
  - The Wallets tab switched and showed the highlight.
  - A double tap on Settings opened one screen, and one Back returned to Overview.
  - Opening Settings, pressing Back and tapping Settings 0.15, 0.3 or 0.5 s later reopened it each time. One Back then returned to Overview, so no duplicate screens were left.
  - A tap landing at the same moment as Back, during the closing animation, was not registered.
  - A test tap opened Add Wallet, which was left without saving.

### Still open

- Press latency and tab-switch time were not measured with a timer this round. The 2026-12-13 numbers are the latest timing evidence.
- Not checked on screen: dark mode, 2× font size and 320 dp for the tab highlight; physical phone; release build.
- BT-002 phases 2 (licence audit), 5 (wider motion), 6 (sound and haptics: needs new packages), 7, 8 and 9 have not started.

---

## 2026-12-13: Publish Bulsa 2.1.1, Android build 18

### Status

- PR [#19](https://github.com/marvinmanasan/BudgetTracker/pull/19) (`perf/preload-tabs` → `main`, 14 commits) merged with a merge commit, `0b68761`.
- GitHub release [v2.1.1](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.1.1) published and marked Latest, with `Bulsa-2.1.1.apk` (107,842,855 bytes, SHA-256 `1077A680…FA227`) from EAS build `fb86ef86`, source `15edb1c`.
- README and release notes name 2.1.1 as the latest release.
- Not yet recorded: a phone test of build 18 (the tab-speed fix). Build 17 was checked on the phone.

---

## 2026-12-13: Near-instant tab switches

### Why

On the phone (test build 17), switching tabs had a noticeable delay. Each switch re-read every data type, and every read (even with unchanged data) redrew all four tabs: a "loading" notice, a "data" notice and a "done" notice per type.

### Changes

- A database change counter (`src/storage/data-version.ts`) that `withDatabase` bumps only when SQLite's `total_changes()` moves. Copies re-read only when the counter moved since they were read; a save during a read leaves the copy stale.
- Focus re-reads wait for the next frame, so the new tab paints first. Identical results and quiet refreshes never notify screens.
- Tabs: `lazy: false` (all four drawn at start, behind the splash) and `freezeOnBlur` (hidden tabs never redraw).
- Wallets no longer flips its Transfer-ready state on every blur (the ref still blocks stale presses); Activity keeps the same empty selection on blur.

### Checks

- New `checks/data-version.cjs` (real SQLite: reads keep the counter, writes bump it once, no-op writes do not); `checks/shared-data.cjs` covers re-read only after changes, no redraw for unchanged data, a save during a read, and retry after a failed read.
- `npm test`, `npx tsc --noEmit`, `npx expo lint`: all pass.
- Emulator timing, tap to the new tab drawn, 12 switches (temporary log, removed):

| | Before | After |
|---|---|---|
| Expo Go dev mode | 62–110 ms, first visits 258–484 ms | 50–58 ms, first switch after a pause about 220 ms |
| Production bundle (`--no-dev --minify`, as in the APK) | not measured | **18–22 ms** (about one frame), first after a pause 35–48 ms |

- After a ₱2 test expense, Wallets (Cash ₱1,005.00 → ₱1,003.00) and Activity updated; the record was deleted afterwards (back to ₱1,005.00).
- Not measured on the phone itself; the Oppo A16 is slower than the emulator.

---

## 2026-12-13: Preload tabs and fix app flows (branch `perf/preload-tabs`)

### Why

Switching tabs briefly showed "Reading your records…" because every tab re-read all records on each visit. A full audit of every flow then found 25 problems, the worst being that saving an expense, income, transfer or reset stacked a second copy of the whole tab bar, so Back walked through old screens.

### Changes

- **Preload:** one shared copy per data type, read once at start (splash kept up to 3 s). Screens show it at once and refresh quietly; a failed quiet refresh keeps the figures with a small error line. Restore, reset, undo and category changes refresh everything.
- **No stacked copies:** saves go back to where the user started with a short "Saved" message; links to a tab (Manage Wallets, Return Home) return to the existing tab bar.
- **View Wallet Activity** is its own stacked screen; Back returns to the wallet.
- **Double taps** never open a screen twice (shared guard on every push).
- **Discard changes?** on every form with typed changes; one white confirm popup replaces the native alerts (delete goal, delete spending limit, monthly limit delete, discard entry, remove category).
- **Smaller fixes:** Hidden Wallets phone Back, plan delete, Transfer wallet setup returns and selects like Add Expense, Transfer picker closes before moving on, monthly Set opens Monthly Limit, category limits stay on screen, Activity delete from select mode uses the list popup, a new savings goal is shown after saving, "Show on expense form" saves with the form, unreachable new-plan code removed.

### Checks

- `npm test` (with the new `checks/shared-data.cjs`), `npx tsc --noEmit`, `npx expo lint`: all pass.
- Emulator (Expo Go, 411 dp, light): 9 fast tab switches with no "Reading…"; a double tap on Settings opened one screen; Add Expense discard popup (Keep Editing / Discard Changes); a ₱1 test expense saved back to Overview with "Expense saved to Cash." and was then deleted (Delete Record / Keep Record, Undo shown); Settings → Manage Wallets → Back → Overview → Back exits; View Wallet Activity → Back returns to Cash; monthly Set opens Monthly limit; Hidden Wallets phone Back returns to the list.
- Found and fixed on the emulator: a "no monthly limit" value (null) was treated as "not loaded", so Budgets kept showing "Reading monthly limit…".
- Not seen on screen: 360/320 dp, 2× font and dark mode for the new message and popups; Transfer, savings and plan flows (covered by checks).

---

## 2026-12-13: Close script recovers from a stuck ADB server

### Why

`npm run emulator:close` stopped with "ADB did not respond to 'devices'. Emulator shutdown could not be verified." The ADB server had hung, so every adb command waited forever, even though the emulator itself was fine.

### Changes

- `scripts/close-emulator.ps1`: when listing devices times out, it restarts only the ADB server (`adb kill-server`, then stops leftover adb.exe from this SDK if that hangs, then `adb start-server`), waits for the emulator to reconnect, and retries once. The emulator is never force-closed.

### Checks

- With the hung server still running, `npm run emulator:close -- -Choice a` restarted ADB, closed Bulsa_API_36 normally, and reported Expo not running. No emulator processes were left.

---

## 2026-12-13: Publish Bulsa 2.0.0, Android build 16

### Status

- PR [#16](https://github.com/marvinmanasan/BudgetTracker/pull/16) (`feat/ui-ux-redesign` → `main`) merged with a merge commit, `acab1a4`.
- GitHub release [v2.0.0](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v2.0.0) published and marked Latest, with `Bulsa-2.0.0.apk` (107,810,079 bytes, SHA-256 `DECF51E7…BE1E`) from EAS build `357cc25c`, source `6bbec9d`.
- The release was first planned as 2.1.0 (test build 15). The user chose 2.0.0 for the public release, so the version went back to 2.0.0 with versionCode 16.
- README now names 2.0.0 as the latest release.

---

## 2026-12-12: Redesign the remaining screens (rows 8–10); release 2.0.0

### Status

- The user tested test build 14 (2.0.0) on their phone and approved it, then asked for rows 8–10 to be built.
- Test build 15 (labelled 2.1.0) was tested on the phone and approved. The user then chose to release this work as **2.0.0**, so the version went back to 2.0.0 with **Android build 16** (versionCode must always increase).

### Changes

- **Edit Expense/Income** (`entry-form.tsx`, edit mode): the review popup is white, with the category icon, the signed amount, "category · wallet · date", the before → after rows, Save Changes and a soft Keep Editing. No delete button on the edit screen (decision 2b).
- **Edit Savings Record** (`savings-correction-popup.tsx`): every step uses the white popup; the edit step has an icon header and the bordered amount card.
- **Add Wallet** and **starting-balance setup** (`wallets/add.tsx`, the setup branch of `wallets/[id].tsx`): icon header, big bordered amount card, Include switch card, one hint, button pinned at the bottom.
- **Arrange Wallets**: one card with position number, wallet icon tile and drag handle; the lifted row uses the selected style. Drag behavior unchanged.
- **Hidden Wallets**: each hidden wallet has a one-tap **Restore Wallet** chip (same storage call as the wallet page).
- **Backup and Restore**: icon card for what is included, soft Share and Restore buttons, Recovery Copy card, Save pinned at the bottom (Android). The restore review is a white popup with before → after count rows; typing RESTORE is kept. With text above 1.3×, the Downloads hint moves out of the pinned footer so the footer stays small.
- **Reset Selected Data**: chips for where and what to remove, Preview Selection pinned. The typed RESET step is gone: one confirm popup with **Delete Selected Records** and **Keep Records**. Nothing is deleted before the destructive tap.
- **Legacy plan editor** (`budget-period.tsx`): name card, amount card, date chips, header trash with a confirm popup.
- **List popups** (spending limits, category limits, monthly history, spending plans): white popups with a Close button.

### Checks

- `npm test`, `npx expo lint`, `npx tsc --noEmit`: all pass. Checks updated for the Reset popup (no deletion before the destructive tap; Keep Records deletes nothing), the Restore chip, the restore review and the plan editor.
- Emulator (Expo Go, 411 dp, light): Add Wallet, setup, Arrange, Hidden Wallets (hid Maya; the Restore chip brought it back), Backup, Reset (Keep Records deleted nothing; Total Budget stayed ₱1,040.00), the limits and category popups. 320 dp, 2× font, dark: Add Wallet, Backup (found and fixed the tall footer), Reset confirm.
- Not seen on screen: the edit review, savings fix and legacy plan editor (covered by checks only).

### Open

- Shared kit ideas from the build: an `icon` prop on `BulsaButton`, a pick-several mode on `Chip` (Reset uses a local CheckChip), and a background option on `IconTile`.
- `src/components/manage-row.tsx` is unused; Activity and Budgets have near-copy icon buttons.

---

## 2026-12-12: Commit, test build 14 and next-round drafts

### Status

- Commit `cec6460` on `feat/ui-ux-redesign` (not pushed, not merged): compact amounts, the review-row fix, Wallet details, Adjust Balance, header delete, the Overview gap, and the Wallets card stacking.
- Test APK 2.0.0, Android build 14, started on EAS from that commit (preview profile).
- Drafts for every remaining old-design screen are on the design canvas, rows 8–10: Edit Expense/Income and review, savings record fix, Add Wallet, starting-balance setup, Arrange, Hidden wallets, Backup and restore review, Reset and confirm, the legacy plan editor, and 4 list popups. The user's choices are in `docs/decisions.md` (“Next redesign round”). Not coded yet.

### Open

- Build rows 8–10 after the user's final review, with dark mode and checks at 411, 360 and 320 dp.
- `src/components/manage-row.tsx` is unused, and Activity and Budgets have near-copy icon buttons. Clean up both, then measure the bundle size again.

---

## 2026-12-12: Redesign Wallet details and Adjust Balance

### Why

The user asked for these two screens to match the redesign. Drafts were approved on the design canvas (row 7) with answers 1b (shorter sentences), 2b (Counted my cash picked by default), 3a (reason chips as drafted) and 4 (my call). The user then asked for a delete button consistent with other forms, so it became the header trash button used by spending limit, monthly limit and savings.

### Changes

- **Wallet details** (`src/app/wallets/[id].tsx`): wallet icon, name and a pencil Rename button. Rename opens a popup. One balance card holds the recorded balance, the Include switch and a short hint. Adjust, Activity and Hide/Restore are one icon list with subtitles. Delete matches the other edit screens: a round trash button beside Back, shown only for a wallet with no history; it opens a confirm popup (Delete Wallet / Keep Wallet) instead of the system alert. On widths under 340 dp or with text above 1.3×, the name moves under the icon row so it never breaks mid-word. The intro/entry starting-balance setup screen is unchanged.
- **Adjust Balance** (`src/app/adjust-balance.tsx`): wallet row with the recorded balance (drops under the name when tight), a big Actual balance field with a live “₱X less/more than recorded” line, reason chips (Forgot to record, Counted my cash, Bank fee, Interest, Other with typed text), one hint, and Review pinned at the bottom. The review popup matches Review Expense: icon, big signed change, “reason · wallet · Today”, before → after rows, Confirm and Keep Editing. Stale-balance refresh and the zero-change rule are kept.
- **Kit** (`bulsa-ui`): `ListRow` takes a `subtitle`; new `walletIdIcon` (same mapping as the Wallets tab) and icons `scale`, `list`, `hide`, `show`, `up`, `down`.
- Check `adjustment-refresh-ui` covers the default reason, the live difference, Other needing text, and the new review rows.

### Checks

- `npm test`, `npx expo lint`, `npx tsc --noEmit`: all pass.
- Not yet seen on the emulator or phone.

### Follow-up polish (same day, from the emulator pass)

- `ChangeAmounts` draws the arrow as an icon: the Roboto “→” sat small and low.
- Wallets tab: on text above 1.3× or widths under 340 dp, Adjust moves under the Total Budget amount instead of shrinking it (`TotalBudgetCard`).
- Overview: the greeting sits 12 dp closer to the bulsa top bar.
- Adjust Balance: Other is a dashed add chip until picked, as drafted. Rename field has the drafted 2 dp accent border.
- `wallets.tsx` and `transfer.tsx` now use the shared `walletIdIcon` (duplicate mapping removed, same icons).

### Emulator checks (Expo Go, Bulsa_API_36)

- 411 dp light: Wallet details, Rename popup, Adjust Balance (live difference, default reason), review and save (₱1,017.00 → ₱1,005.00).
- 360 dp (Oppo A16 size): Review Expense rows show both amounts; Overview gap; GCash delete button and confirm popup (kept, not deleted).
- 320 dp at 2× text: Overview, Wallets card, Wallet details (stacked name), Adjust Balance, review rows wrapping under labels.
- 360 dp dark: Wallet details, Adjust Balance, review.
- Display and font reset afterward; app set back to Light.

---

## 2026-12-12: Review rows no longer hide the new amount

### Why

On the user's Oppo A16 (build 13), the Review Expense popup showed "Cash ₱59.00 →" with the new amount missing. The before → after line was one nested Text. Android measured it narrower than the phone's own font drew it, so the bold new value wrapped onto a hidden line.

### Changes

- New shared `ChangeAmounts` in `bulsa-ui`: before, arrow and after are separate Texts in a wrapping row. On narrow phones or large fonts the new value moves under the old one, and the whole group moves under the label.
- Used in the Add/Edit Expense and Income review, the shared money review (Edit Total Budget, Activity edits), the Transfer review and the Edit Total Budget wallet list.
- Checks `transfer-setup-ui` and `adjustment-review-ui` now assert on `ChangeAmounts` and that no nested arrow Text is left.

### Checks

- `npm test`, `npx expo lint`, `npx tsc --noEmit`: all pass.
- Not seen on the phone yet. Needs a new APK.

---

## 2026-12-11: Compact money amounts

### Why

On the user's phone (Oppo A16, test build 2.0.0), amounts looked spread out: "₱862 . 08", "Dec 11 , 2026". Money text used tabular (fixed-width) digits. On that phone's font, the dot and comma took a full digit width.

### Changes

- Removed `fontVariant: ['tabular-nums']` from every money and date text (23 files). Digits now use the font's normal spacing.
- Kept it only for the small position numbers in Arrange wallets.
- `transfer.tsx`: removed the unused `tabularNumbers` style. One-item style arrays became plain styles.

### Checks

- `npm test`, `npx expo lint`, `npx tsc --noEmit`: all pass.
- Not seen on a device yet. The emulator uses a different font, so the phone is the real check.

---

## 2026-12-11: Redesign Overview, Wallets and Settings; dark mode pass

### Why

The user liked the structure of these three screens but wanted them to match the redesign. They asked to keep the original sentences, and to keep the old Total Budget card's size and padding while adding the new icon. They also asked that dark mode work everywhere.

### Changes

- **`TotalBudgetCard`** (shared, in `bulsa-ui`). The original card's size and padding (20), the 36/700 amount, a caption, and a wallet icon. Used on Overview and Wallets.
- **Overview.** A settings icon button. The original greeting and captions are kept. Add Expense / Add Income have icons. The period summary uses SegmentedControl with a compact date line and icon income/expense cards. The limit and savings cards match the Budgets status card, with "Budgets ›" and "Savings ›" links. The savings sentence becomes a short hint.
- **Wallets.** An "Add wallet" chip. Adjust is a chip on the card, and the ⓘ about button keeps its original text. The Transfer Money row keeps "From one wallet to another" under its title. Wallets are one list with "Set balance" chips and a "Not included" note. "Hidden wallets" is now a link.
- **Settings.** Appearance is a switch with icons, still applied on Save Settings. Your Records is an icon list. The original sentences and the full Privacy and Storage text are kept.
- **Dark mode.** The dark `summary` color now differs from `soft`, so hero cards stand apart. All redesigned screens use theme tokens only.

### Checks and evidence

- `npm test` (82 checks), `npx expo lint` and `npx tsc --noEmit` pass.
- Expo Go at 360 dp, in light and dark: Overview, Wallets and Settings render correctly. The earlier five areas were also checked in dark.
- One issue was found and fixed: the Transfer Money title split mid-word beside its long subtitle, so the subtitle now sits under the title.
- The emulator was reset to light and the default size afterwards.

### Still open

- Check on a real phone.

---

, Transfer, Budgets, Activity and Add Expense/Income

### Why

The user wanted these screens to be easier for people who aren't comfortable with technology. The goals were fewer sentences, fewer things to type, simple icons, one consistent look, and every function kept. Drafts were approved on a design canvas before any code changed.

### Changes

- **Shared kit (`src/components/bulsa-ui.tsx`).** Chip comes in three kinds: choice (white; when selected, tan with a brown border and a check), value (soft, for Today, Cash and dates) and add (dashed, for "Add note" and "Transfer/Cash-out fee"). The kit also adds ChipGrid (equal-width and adaptive), SegmentedControl, AmountCard (big ₱), ListRow, IconTile, InfoHint and DateChip. BulsaScreen has a `footer` for the one pinned primary button. CenteredPopup has a `plain` option, a white card with no Back row, used by the reviews.
- **Edit Total Budget.** A hero with the current total and an Add / Subtract / Set exact switch. Wallet cards show before → after amounts and are auto-picked when only one wallet qualifies. Splits are pre-filled evenly, with the remainder on the last wallet. The reason is a chip (Recount, Forgot to record, Fee or interest, Other), so nothing needs typing.
- **Transfer.** From and To cards with a swap button. The last pair is remembered, and when exactly two wallets exist they are picked for you. The fee and note are hidden behind chips, and the date is a Today chip. The picker is a bottom sheet with "Not enough" and "Set up" badges.
- **Budgets.** The status card keeps the same progress logic. There is one month line and one Manage card of icon rows. A new limit asks for the amount and Repeats on one screen, and custom dates end at month end by default. Review has Edit links. Category limits show bars. Savings has goal chips, a goal card and minimal record forms. The seven repeated "doesn't move wallet money" sentences are now one hint.
- **Activity.** A search bar, Filters with a count badge, removable filter chips, a collapsible spending card with bars, icon rows and friendly date headers. Select mode has a bottom action bar, and Undo is a snackbar. Record details have destructive Delete styling.
- **Add Expense / Income.** An Expense/Income switch, a big amount, and category chips with icons in an adaptive grid. Custom categories can pick one of 20 icons (optional; the tag icon otherwise). The wallet chip remembers the last wallet used. Today and Add note are chips.
- **Data.** Database schema v14 adds a nullable `custom_choices.icon`. Backups are version 6 and carry the icon; v1–v5 backups still restore, with no icon. Preferences gain optional remembered wallet ids, and a bad value is dropped instead of blocking settings.
- **Colors.** There is a new `outline` token for add chips (3.5:1 on white). The dark `selected` color now differs from `soft`.

### Checks and evidence

- `npm test` (80 checks, including the new `checks/category-icons.cjs`), `npx expo lint` and `npx tsc --noEmit` pass.
- UI checks were rewritten for the new screens. Behavior asserts (money values, payloads, signatures, validation, stale reviews, guards) were kept or added.
- Three parallel code reviews found 1 bug (category names like "constructor" resolved through Object.prototype) and several risks. All were fixed with asserts.
- Expo Go on the Android emulator:
  - At the Oppo A16 size (360 dp), Budgets, Activity, Add Expense, the new-category icon picker, Adjust Total Budget and Transfer matched the drafts.
  - At 320 dp with font 2.0, the layouts adapted: chips went to one column, the switches stacked, and the month line and Set chip wrapped.
  - Two layout issues found there were fixed: the Add/Subtract/Set switch wrapped into uneven rows, and the month line split apart.
  - The emulator screen and font were reset afterwards.
- The Android JS bundle (`expo export`, Hermes) went from 4,562,387 to 4,649,780 bytes (+87 KB, +1.9%) for the five areas and the shared kit. APK size was not measured.

### Still open

- Not yet checked: a real phone, dark mode on every screen, and the screens outside these five areas.
- Deviations from the drafts:
  - Category grids drop to fewer columns rather than split a word.
  - The check on a selected chip wraps above its label when tight.
  - The new-category picker is a centered popup, not a bottom sheet.
  - Activity's wallet section is labeled "Payment method".
  - Savings uses a bar, not a ring.
  - The Spending limits, History and Plans rows open popups instead of expanding.
- Possible clean-up: `manage-row.tsx` is unused, and there are local icon buttons (Activity `ActionButton` and `DeleteButton`, Budgets `SoftButton`) that a `BulsaButton` icon prop would replace. Unused files are not bundled, so this would not shrink the app.
- The open questions from review are decided in [decisions](decisions.md), under "Review follow-ups for the redesign":
  - A transfer fee stays deletable on its own.
  - Saving a monthly limit now checks the limit hasn't changed.
  - Back after changing an edit started on Review asks before discarding.

---

## 2026-12-10: Adapt layouts to every phone size and font setting

### Why

On a 360 dp phone (Oppo A16), category buttons split words in the middle ("Transp/ort", "Shoppi/ng", "Badmin/ton"). The chip grid chose three columns from the window width alone. It ignored screen and card padding and the phone font setting, so each label had about 57 dp for words that need about 70 dp.

### Changes

- **Shared screen-size rules** (`src/lib/responsive.ts`, `src/hooks/use-responsive.ts`). Text keeps its design size and follows the phone font setting with no cap. The layout adapts to the room that is really available.
- **Side padding.** Screens narrower than 380 dp use 16 dp side padding instead of 24 dp (`BulsaScreen`). Phones 380 dp and wider look the same as before.
- **Category buttons.** They measure their grid and the longest word at the real text size, then use the most columns (3, 2 or 1) where that word fits on one line. Words are never split. On the Oppo A16 they show two columns. Category icons grow with the font setting instead of being clipped.
- **Icons.** `BulsaSymbol` replaces direct `SymbolView` use on Wallets, Savings and the delete button. On Android, expo-symbols draws icons as text, which grows with the font setting inside a fixed frame and was cut off at large text sizes. The frame now grows too.
- **Day/Week/Month/Year.** These sit four across when they fit, otherwise in a 2×2 grid. They no longer scroll sideways with options hidden.
- **Income/Expenses cards and Add Expense/Add Income.** They stack based on the measured content width and the font setting, replacing fixed thresholds.
- **Money amounts.** The Overview Total Budget and the Income/Expenses amounts stay on one line and shrink, never below 50%, instead of wrapping in the middle of a number. Amounts are never cut off with "…".
- **Transfer review.** On narrow phones or with larger text, each wallet balance label sits above its before → after amounts.
- Money, storage, routes, features, colors and wording did not change.

### Checks and evidence

- `npm test` passed (all checks, including the new `checks/responsive.cjs` and an updated `checks/choice-chip-groups-ui.cjs`), along with `npx expo lint` and `npx tsc --noEmit`.
- Expo Go on the Android emulator, with the screen set to the Oppo A16 size (720×1600 at 320 dpi, which is 360×800 dp):
  - At font scales 1.0, 1.3 and 2.0, category words stayed whole (2, 2 and 1 columns). Icons were fully visible, and Day/Week/Month/Year and the Income/Expenses cards adapted.
  - Transfer review stacked its balances. Wallets, Budgets and Activity fit.
- On a 320 dp screen, categories used two columns with whole words.
- At the default 411 dp, Overview and the three-column category grid looked the same as before.
- The transfer review was opened but not confirmed, and the emulator screen and font were reset afterwards.
- On a real Oppo A16 in Expo Go, the developer reported that everything looked good.
- Android JS bundle (`expo export`, Hermes): 4,558,102 bytes before and 4,562,387 after (+4.3 KB, +0.09%). This is the JS bundle only; APK size was not measured.

### Coverage

The shared parts adapt on every screen. Each screen was not checked on every size.

| Part | Applies to |
|---|---|
| Side padding (16 dp below 380 dp, else 24 dp) | Every screen that uses `BulsaScreen` |
| Icon frames that grow with the font setting | Every icon that uses `BulsaSymbol` |
| Category chip columns | Expense and income categories, and category limits |
| Bottom tabs (already adaptive before this change) | All tabs |
| Content width capped at 600 dp and centered | Every screen that uses `BulsaScreen` |

| Tested | Not tested |
|---|---|
| Emulator widths 320, 360 and 411 dp | Tablets, foldables and widths under 320 dp |
| Font scales 1.0, 1.3 and 2.0 | Other font scales |
| Overview, Add Expense, Wallets, Budgets, Activity, Transfer (form and review) | Settings, Savings, Spending limit steps, Category limits, Edit entry, Backup and restore, Reset data, Add wallet, wallet details, Monthly limit |
| Real Oppo A16 in Expo Go (developer, overall check) | Other real phones; iOS (not a shipped target) |

Landscape does not apply because the app is locked to portrait.

### Still open

- Check the untested screens above at 320 and 360 dp with font scales 1.0 and 2.0.
- Before the first measurement (one frame), the chip grid uses a deliberately generous estimate and can briefly show fewer columns. At the default 411 dp size, the measured layout keeps three category columns as before.
- Unused Expo template files (`app-tabs`, `themed-text`, `themed-view`, `hint-row`, `ui/collapsible`, `web-badge`, `animated-icon`, `external-link`, `storage-check.web`, `constants/theme.ts`, `use-theme`, `use-color-scheme`, `global.css`) and unreferenced images are not loaded by the app, so they are not in the bundle. Removing them would only tidy the repository; it would not make the app smaller or faster. They were left in place pending a decision.

---

## 2026-12-10: Prepare Bulsa 1.3.0 Android build 11

The app and npm package version are now 1.3.0. Android build 11 keeps the existing application ID and is one build number above the published 1.2.5 APK. The release notes remain under Unreleased until the new APK is ready to publish.

---

## 2026-12-10: Safely close the emulator from the terminal

- Use npm run emulator:close to request a normal emulator shutdown. Choose whether Expo should stop too.
- The close command stops waiting when ADB hangs or returns an error. It reports a normal close only after ADB successfully reports that the emulator is no longer listed.
- Expo stops only when the listener belongs to this checkout's Expo start command. The script leaves other listeners alone.
- PowerShell checks covered the actual launcher command shape, unrelated commands, an ADB timeout, failed responses, and valid and invalid device lists. A live shutdown was not part of this check.
- The public [emulator guide](emulator-scripts.md) covers setup, both close choices, and the Expo Go limits. The architecture and data model describe how a wallet split is saved.

---

## 2026-12-10: Set the exact Total Budget and split adjustments across wallets

### Why

The Adjust Money QA audit found that switching modes carried the amount into a different operation. The negative-balance wording could misdescribe an improvement, field errors lingered, and the refresh action was outside an outdated review.

### Changes

- **Set Exact Total Budget** sets the combined total. Choose one included wallet for the full change, or choose several and enter a positive portion for each. Review shows the total and each selected wallet before and after.
- Switching modes clears the amount and portions while keeping wallet choices and the reason. Editing a field clears its old validation message. An outdated review offers **Refresh and Review Again** in the popup and asks you to choose wallets again.
- The negative warning distinguishes a wallet that would fall below zero from one that would remain below zero. The existing cards, arrows and money rules still apply.
- The split must add up to the total change exactly. Storage rechecks the reviewed ledger and saves all wallet adjustments in one transaction. Activity shows one entry per adjusted wallet.

### Checks and evidence

All 62 automated checks, Expo lint, and TypeScript passed. Tests cover mode changes, split validation, stale reviews, and a simulated failure during the second write that rolls back both entries. On Android Expo Go, a split short by one centavo was blocked. Correcting it showed a ₱50.10 decrease across ₱20.00 and ₱30.10 wallet portions. Canceling returned to the unchanged Wallets total.

### Still open

A second Expo Go check on the separate QA emulator saved a Set Exact Total Budget split with fictional balances. The total went from ₱1,500 to ₱1,250.25. Cash reopened at ₱400 and GCash at ₱850.25. Activity showed two adjustment entries with the correct amounts, wallet balances, and QA reason. Both balances and Activity entries survived closing and reopening Expo Go. Rollback was verified in isolated SQLite. Standalone APK verification remains open.

---

## 2026-12-10: Resolve Expo dependency advisories and the SafeAreaView warning

### Changes

- Expo's fingerprint tool now uses the patched minimatch 11.0.10 already installed for linting. The npm override applies only to that tool and can be removed when Expo updates its dependency.
- The settings loading and retry screen uses the same safe area component as other Bulsa screens. It reuses Expo Router's existing provider and keeps the same content and styles.
- The user guide, feature list, decisions, release notes, and contributor setup now describe the category cap fix and Expo Go preview.

### Verification

All 62 test scripts, Expo lint, TypeScript, and all 20 Expo Doctor checks passed. npm audit reported zero vulnerabilities. Expo's fingerprint tool generated a fingerprint from 40 sources. A fresh Expo Go launch displayed Overview, and the Android log for the new Expo Go process did not show the SafeAreaView warning.

---

## 2026-12-10: Clear the Expo Go package warning

Expo SDK 58 expected React Native 0.88.2, but the local checkout had 0.88.1. Expo CLI updated React Native to 0.88.2. The dependency update is recorded in a separate commit from the category cap fix.

Expo's dependency check reported that packages are up to date. Expo Doctor passed all 20 checks. The category cap regression, lint, and TypeScript also passed after the update. Expo Go initially showed a missing react-native/setup-env error. The installed package contained the file. After reconnecting Android, restarting Metro with a clean cache, and relaunching Expo Go, Bulsa loaded its Overview screen.

---

## 2026-12-10: Save only the category caps shown in Review

### Bug and reproduction

Open a test spending limit of ₱500 with a Food cap of ₱400. From Review, edit Category Limits, select Travel, and type 50. Press Back without adding the cap or pressing Done. Review shows only Food, but Save included Travel in the data sent to storage.

### Fix plan

1. Add a check that follows the same edit, Back, and Save actions and compares the Review with the data passed to storage.
2. Save the category caps already accepted in the form. Keep the existing validation of their combined amount.
3. Rerun the regression, nearby Budgets checks, lint, and TypeScript.

### Changes and evidence

- Save now validates and writes the same category caps that Review displays. Add Category Limit and Done still apply valid edits.
- The new regression failed before the fix because Save included Travel. It passed after the fix and confirmed that the save contained only Food.
- The full npm test suite, Expo lint, and TypeScript passed.

### Expo Go verification

Expo Go passed on Bulsa_API_36 on December 10, 2026. I created a temporary ₱500 Custom Dates limit for December 20, 2027 with a ₱400 Food cap. I entered ₱50 for Transport and used the Back arrow without adding it or tapping Done. Review listed only Food. After Save and reopening from Budgets, only Food was saved. I repeated Back and Save on the existing limit and confirmed the same result. I deleted the temporary limit and confirmed its row disappeared while the active weekly limit remained visible.

This run covered Expo Go. The standalone APK was not tested for this fix.

---

## 2026-12-09: Fixes from the 1.2.5 QA audit, keeping the design

### Why

Codex's Android QA of 1.2.5 (`.expo/bulsa-1.2.5-qa/qa-report.md`, local only) found four problems:
1. **Release blocker:** after a transfer with a fee, Save Backup, Share Backup and restore review failed with "This file is not a valid supported Bulsa financial backup."
2. Activity showed **Recorded Target** ₱250.25 after the Total Budget was set to ₱1,250.25. It is the wallet's balance, but it read like the Total Budget.
3. A category limit larger than the spending limit passed the Category Limits step and failed only at Save. The error then stayed after the amount was fixed.
4. With no older custom plans, **New Plan for Custom Dates** was missing, because the Spending Plans row is hidden.

The user asked for fixes that change the design as little as possible.

### What did not change

- Layout. Codex's earlier fix (git stash "pre-1.2.5-reset local changes 2026-12-09") always showed the Spending Plans row and stacked the review as Before / New captions. The user turned both down. The review keeps its before → after arrows, and no row was added.
- Money rules, wallet choice, no-op adjustments, backup format (version 5), and the storage check for category limits.
- "Set Exact Balance" sets the whole Total Budget through one chosen wallet. The user will review that logic separately.
- No APK was built.

### Changes

- `src/lib/backup.ts`: `transfers.createdAt` may be ISO UTC (fee transfers) or the older SQLite format. Both are kept verbatim.
- `src/lib/activity.ts`: adjustment details add **Adjustment Amount** and rename the target to **Wallet Balance After Adjustment**. Other balance changes keep **Recorded Target**.
- `src/app/edit-total-budget.tsx`: **Adjustment:** → **Adjustment Amount:**. The below-zero warning names the chosen wallet. `MoneyReview` is unchanged.
- `src/lib/spending-limits.ts`: new `validateLimitAllocations(limitCentavos, rows)`, also used by `limitAllocations`.
- `src/app/spending-limit.tsx`: category limits are checked when adding one, leaving the Category Limits step, returning to Review after lowering the amount, and before Save. Errors show on the Category Limits step and clear when a field changes.
- `src/components/spending-limits-panel.tsx`: when no older custom plans exist, the Spending Limits row adds a secondary **New Plan for Custom Dates** button after **New Spending Limit**. It opens the steps with Custom Dates picked.
- Backup, Activity, limit-steps and adjustment-review code and checks reuse Codex's stash. The review and shortcut parts were rewritten to keep the design.

### Label changes

| Where | Before | After |
|---|---|---|
| Activity adjustment details | Recorded Target | Wallet Balance After Adjustment |
| Activity adjustment details | (none) | Adjustment Amount |
| Review Total Budget | Adjustment: | Adjustment Amount: |
| Review Total Budget, below zero | Generic "Corrected records exceed…" | "`<Wallet>` would fall below zero after this adjustment." |
| Spending Limits row (no custom plans) | (none) | New Plan for Custom Dates |

### Checks

- `checks/backup.cjs`: ISO transfer timestamps accepted; bad ISO forms and ISO in other tables rejected. A real SQLite ledger with a fee transfer and a fee-free transfer is saved to device, shared, and restored over a ledger that already has a fee transfer. Transfers, fee rows, timestamps, activity order, monthly spending and balances match.
- `checks/activity.cjs`: new adjustment labels.
- `checks/adjustment-review-ui.cjs` (new, in `npm test`): arrows kept, **Adjustment Amount**, wallet-named warning, other included and excluded wallets unchanged, no-op has no Confirm.
- `checks/spending-limit-steps-ui.cjs`: cap equal to the limit saves; one centavo over (one cap or two caps) is caught on the step; lowering a saved limit sends you to Category Limits; correcting clears the error and saves.
- `checks/budgets-ui.cjs`: shortcut shown in Spending Limits without custom plans, opens Custom Dates, hidden when custom plans exist.

### Optimization

Scope: every file touched above and the checks that cover them. Behavior is identical.
- `src/lib/backup.ts`: the exact ISO UTC timestamp check was written out 3 times. It is now one `isIsoUtc` helper.
- `src/app/spending-limit.tsx`: Save validated the category rows, then rebuilt them for storage. It now validates once and saves those rows. Repeated message code became `clearMessages()`, `showIssue()` and `AMOUNT_ISSUE`.
- Android JS bundle (`npx expo export --platform android`, Hermes bytecode): 4,553,450 bytes before these fixes, 4,552,404 after the fixes, 4,552,363 after the cleanup. This is not APK size.

### Verification

- `npm test` passed (all checks), before and after the cleanup. `npx expo lint` and `npx tsc --noEmit` passed.

### Still open

- Check in Expo Go on the emulator: fee transfer then Save Backup, adjustment labels, category cap error, shortcut.
- Build an APK and verify export, share and restore over existing fee-transfer records. A share handoff to another app is not verified.
- "Set Exact Balance" logic: the user will raise it separately.

---

## 2026-12-09: One command to open Bulsa in Expo Go on the emulator

### Why

The user wants one command to run on their own, without asking the assistant. It should open the emulator with Bulsa in Expo Go from the local code, with the whole emulator window on screen.

### Changes

- **New `scripts/open-emulator.ps1`**, run with `npm run emulator`. It:
  1. Starts the `Bulsa_API_36` emulator if none is running. Its console log window is hidden, and it keeps running after the script stops.
  2. Waits for Android to finish booting.
  3. Shrinks the emulator window to fit the screen height, keeping its shape. It moves it to the right edge with room for the side toolbar and keeps it on top. It works in real screen pixels, so it also works at 200% display scaling.
  4. Starts Expo (`--go --port 8082`) in the same terminal, then opens Bulsa in Expo Go through `adb reverse` and an `exp://127.0.0.1:8082` link.
  - If Expo is already running on port 8082, it only opens the app.
- **`package.json`:** new `emulator` script.

### What did not change

- App code. Nothing is built or installed: this is an Expo Go preview, not an APK.

### Checks

- From a stopped emulator and a free port, `npm run emulator` booted the emulator and placed it at x=2009, y=16, size 747×1672, on a 2880×1704 work area. Expo bundled, and Bulsa's Overview showed in Expo Go (emulator screenshot).
- The first run failed: under `$ErrorActionPreference = 'Stop'`, Windows PowerShell 5.1 treats adb's "device offline" message as fatal. The script now uses `'Continue'`.

### Still open

- The user should confirm on their screen that the whole emulator window is visible. A desktop screenshot did not capture the emulator's layered window.

---

## 2026-12-09: Plain-language notes for the 1.2.5 release

### Why

The user found the release's "Fixes" line hard to understand ("A `?` no longer shows between dates…"). They asked for notes that app users can follow.

### What did not change

- The release, its tag, the attached APK and the app itself.
- Older release-note sections.

### Changes

- **GitHub release body** for `v1.2.5`, rewritten for app users:
  - "What's new" grouped by area: Budgets tab, spending limit steps, category limits, savings goals.
  - "Fixes" says what users saw before and what they see now: a dash between dates instead of a question mark, and "Deleting…" instead of "Deleting?".
  - New "How to install or update" steps. They say to install as an update, not to uninstall first, and to save a backup from **Settings → Backup and Restore** first.
  - The APK hash, build commit and test status moved to "Technical details" at the end.
- **`RELEASE_NOTES.md`.** The 1.2.5 "Fixes" bullet uses the same plain wording.

### Checks

- `gh release view v1.2.5` shows the new body, and `Bulsa-1.2.5.apk` is still attached.
- The fix wording matches commit `bc7e621`. It changed `?` to `–` in the past-limit date range and `'Deleting?'` to `'Deleting…'` on the Delete limit button.

### Verification

- **Reported by the user (2026-12-09):** they installed the 1.2.5 APK on their own Android phone as an update over 1.2.4 with existing data and used it offline. Everything worked. This is the user's own test, not one the assistant ran. The release notes and the GitHub release now say so.

### Still open

- These doc changes are on `feat/budgets-redesign` and still need to reach `main`.

---

## 2026-12-09: Released 1.2.5 (Android build 10) on GitHub

### Why

The user asked to publish a GitHub release with the 1.2.5 APK, built only from committed files, and then to update the docs to match.

### What did not change

- App code, version numbers and money logic.
- Older release-note sections.

### Changes

- **GitHub release.** [Bulsa 1.2.5 — Android Build 10](https://github.com/marvinmanasan/BudgetTracker/releases/tag/v1.2.5) is published and marked Latest, with `Bulsa-1.2.5.apk` attached. The tag `v1.2.5` is on `main` at `7e1befd` (the merge of pull request #12).
- **`RELEASE_NOTES.md`.** The 1.2.5 section is no longer a test build. It now has an "Android Release" part with the APK size, SHA-256, build commit and EAS build, like 1.2.4.
- **`README.md`.** The latest download now names 1.2.5 (Android build 10).

### Checks

- `feat/budgets-redesign` and `main` matched GitHub before the release. Neither had uncommitted changes.
- `main` at `7e1befd` has the same files as the build commit `60c53d6`.
- EAS build `2643cca1-0ffe-496c-a600-2fbfc80941ac` records version 1.2.5, build 10 and commit `60c53d6`. It was started about a minute after that commit. EAS does not record whether the working tree had uncommitted files.
- `aapt2 dump badging` on the APK: package `com.marvinmanasan.bulsa`, `versionName` 1.2.5, `versionCode` 10.
- The APK size (107,680,819 bytes) matches the EAS artifact. The SHA-256 of the uploaded asset matches the local file.

### Verification

Before the release, Bulsa ran in Expo Go on the `Bulsa_API_36` emulator. That was not an APK install.

### Still open

- Installing the APK as an update on a phone with existing data, and offline use.
- These doc changes are on `feat/budgets-redesign` and still need to reach `main`.

---

## 2026-12-09: Test build 1.2.5 (Android build 10)

### Why

The user wants to test an APK built from `feat/budgets-redesign` before merging into `main`.

### Changes

- **Version bump.** Version 1.2.5, Android `versionCode` 10. Updated in `app.json`, `package.json` and `package-lock.json`.
- **Version-named docs.** `docs/features.md` now names 1.2.5. `RELEASE_NOTES.md` "Unreleased" is now "1.2.5 — Android Build 10 (test build)".
- **Unchanged.** `README.md` still names 1.2.4 as the latest download until 1.2.5 is released.
- **Branch.** The branch was pushed to GitHub with a draft pull request. `main` is unchanged.

### Still open

- The EAS build result and its APK link, size and SHA-256.
- Install-as-update and offline checks on a phone that has data.
- The merge into `main`.

---

## 2026-12-09: Optimization pass on the Budgets and Savings work

Branch `feat/budgets-redesign`.

### Why

The user asked for a review and an optimization pass. It covers every file touched since the Budgets redesign, plus the files directly related to them. It does not cover the whole codebase. Nothing visible could be lost.

### Scope checked

- **Screens:** `(tabs)/budgets.tsx`, `spending-limit.tsx`, `savings.tsx`.
- **Components:**
  - `budget-plans`, `spending-limits-panel`, `manage-row`, `header-delete-button`.
  - `month-picker`, `monthly-limit-notice`, `monthly-limit-form`, `monthly-limit-history`, `category-budget-panel`, `category-limit-form`.
  - `budget-period-card`, `savings-preview`, `savings-deadline`, `spending-plan-preview`.
- **Data hooks:** spending limits, plans, savings, monthly limit, category plan, ledger.
- **Checks:** the checks for all of the above.

### What did not change

- Anything visible on Budgets, Overview or Savings, apart from the Savings screen's bar now being read by screen readers.
- Money logic, storage and routes.

### Changes

- **Removed unused code:**
  - `MonthlyLimitNotice` had an old default card (with "After Saving", `projected` and `disabled`). No screen uses it; the expense form uses `ExpenseLimitPreview`.
  - The `budgetSummary` and `bare` props were removed. The non-compact notice is now the Budgets card body.
- **Removed an unused `SavingsPreview` mode.** No screen used its `compact` mode. Budgets uses `row` and Overview uses the full card. The repeated route and loading code is shared within the file.
- **New `savings-progress.tsx`.** It is one savings bar for the Overview card and the Savings screen. Before, the Savings screen copy was hidden from screen readers (`accessible={false}`). It now announces "goal, ₱saved saved of ₱target".
- **`category-limit-form.tsx`.** The category list scans every expense. It is now built in a `useMemo` on choices, rows and ledger, not on every keystroke in the amount field.
- **`savings.tsx`.** Simplified the multiple-goals condition.

### Measured

Hermes JS bundle from `npx expo export --platform android`: 4,535,425 to 4,533,437 bytes, which is 1,988 fewer (about 0.04%). This is the JS bundle only, not APK size.

### Checks

- **`budgets-ui.cjs`:**
  - Savings is checked through its row.
  - `hideSetup` hides only first-time setup.
  - The "After Saving" check was removed with its code.
- **`budget-reset-ui.cjs`:** the disabled-link checks for the removed `disabled` prop were removed. The compact Overview label check stays.
- **`theme-ui.cjs`:** renders the shared savings bar in both themes, including its track color.
- **`savings-header-actions.cjs`:** the goal card uses the shared bar.
- **`category-ui.cjs`:** adds a `useMemo` mock.
- `npm test` passed (61 scripts), as did tsc and lint.

### Verification

In Expo Go, Overview showed the compact monthly card and the savings card with its bar. The Savings screen's bar is now in the accessibility tree as "test, ₱0.00 saved of ₱1,000.00". Nothing was saved.

### Decided by the user after this pass

1. **Keep content while reloading** (the user's choice).
   - Each part of Budgets now shows "Reading…" only in these cases: before its first read, when the month changes (monthly card and category limits), or when a read fails.
   - A same-month refresh keeps the current figures and open rows. The new figures replace them when the read finishes.
   - This applies to the ledger, plans, spending limits, monthly card, category limits, monthly history and the Savings row.
   - `useSpendingLimits` returns a new `loaded` flag. The other screens that use it are unchanged.
   - Overview still shows its loading state, as before.
2. **Two "new" buttons.** The user asked that making a new plan be intuitive.
   - "New Plan" in Spending Plans is now **New Plan for Custom Dates**. It opens the limit steps with **Custom Dates** already picked, using a new optional `cadence=Custom` param on `/spending-limit`. Before, it opened the same generic flow as New Spending Limit. It now shows whenever the Spending Plans row is open, not only when a plan is selected.
   - The **Custom** timeline choice is now labelled **Custom Dates**. The stored cadence value is still `Custom`.
   - The Timeline question and the Spending Limits row caption now mention plans for chosen dates, like payday to payday.
   - Checks were updated or added in `budgets-ui.cjs`, `budget-timeline-ui.cjs` and `spending-limit-steps-ui.cjs`.
   - Expo Go:
     - I opened Spending Limits, went to Savings and back, and the row stayed open.
     - The Timeline step showed **Custom Dates**.
     - I backed out without saving.

### Docs updated (2026-12-09)

- **Public:** user guide (Budgets, Savings, refresh behavior, Custom Dates), features, decision log, release notes (Unreleased), and CONTRIBUTING (shared Budgets/Savings components, plus a change-log entry for each change).
- **Local:** budgets-ux-follow-up and the first-time-user test script. Their routes and labels now match the redesign.

---

## 2026-12-08 (follow-up): Spending Limits default and Savings goal buttons

Branch `feat/budgets-redesign`.

### Why

The user asked for three things:
- The Spending Limits row should be open when saved limits exist and closed when there are none.
- "Manage Goal" on Savings should become a delete button that matches Edit Spending Limit, in both look and behavior.
- Each goal card should have its own edit button.

### What did not change

- The savings storage, `deleteSavingsGoal`, and the `/savings-goal?goalId=` editor.
- Deleting still needs a confirmation, and it still copies the goal and its records when the dialog opens.
- The Overview savings card.

### Changes

- **`spending-limits-panel.tsx`.** The row state starts as `null`, and `open = showHistory ?? rules.length > 0`. The row is always shown. It starts open when saved limits exist and closed when there are none. Once the user taps it, their choice wins.
- **`src/app/savings.tsx`: delete button.** The header button is now `HeaderDeleteButton`, the same round trash button as Edit Spending Limit and Monthly Limit.
  - Tapping it opens a native `Alert.alert` titled "Delete savings goal?", with **Keep goal** and **Delete goal**. This follows `spending-limit.tsx`.
  - The message names the goal and its record count, and says wallets and Total Budget stay the same.
  - A failed delete shows its error under the header.
- **`src/app/savings.tsx`: edit button.** The goal card has a pencil + **Edit** pill at its top right (`accessibilityLabel="Edit Savings Goal"`). It opens the goal editor.
- **Removed:**
  - `savings-goal-actions.tsx` (the Manage Goal sheet).
  - `savings-goal-deletion-popup.tsx` (the custom delete card).
  - `checks/savings-goal-deletion-ui.cjs`.

### Label changes

| Before | After |
|---|---|
| Manage Goal ▾ → Goal Options sheet → Edit Goal / Delete Goal | Trash icon (header) + **Edit** pill (goal card) |
| Delete Savings Goal? popup with Delete Goal / Delete Goal And Records / Cancel | Native dialog: Keep goal / Delete goal |

### Checks

- **`checks/savings-header-actions.cjs`, rewritten.** It covers:
  - The shared trash button, and that the old Manage menu is gone.
  - The dialog text and its buttons.
  - That a delete removes exactly what the dialog described.
  - Wording with no savings records.
  - A failed delete showing an error.
  - The card Edit route.
  - No goal actions while loading or on error, with no goal, or with a bad goal.
- **`checks/budgets-ui.cjs`** adds a check that the Spending Limits row starts open with saved limits and closed without.
- `npm test` passed (61 scripts), as did tsc and lint.

### Verification

Android Expo Go on `Bulsa_API_36`:
- Budgets with no saved limits showed Spending Limits closed ("None Yet").
- On Savings, the trash icon opened the "Delete savings goal?" dialog. **Keep goal** kept the goal.
- The card **Edit** pill opened Edit Savings Goal.
- Nothing was saved or deleted.

### Review pass (same day)

I re-read every change on the branch and found two problems:

- **Fixed: a stuck Save button.** On the spending-limit form, leaving the Category Limits step while a new custom category was still saving could leave **Save Limit** disabled for good. The picker only reports "done" while it is on screen.
  - Back is now blocked on that step until the picker finishes.
  - Save on Review no longer depends on the picker.
  - `spending-limit-steps-ui.cjs` covers this.
- **Cleaned up: an empty row in the month picker.** It drew an empty button row, which added a gap in the Budgets card. The row is now drawn only when it has a button.

Note: when a spending limit is active, the Spending Limits row now opens by default. It then also shows the monthly plan view inside it.

### Still open

- Not yet seen natively: the Spending Limits row starting open. The emulator had no saved limits at the time; the check covers it.
- Not tested: TalkBack reading the Edit pill.

---

## 2026-12-08: Budgets tab redesign

Branch `feat/budgets-redesign`. Commits `2d9965b`, `bc7e621`, `b2557dc`, `502ce64`.

### Why

The Budgets tab felt overwhelming. The user named four problems:

- Too many sections.
- Unclear what to tap.
- Plans and limits felt like the same idea.
- The sub-screens were heavy.

The old tab stacked about nine sections, and most buttons looked the same. The goal was the same functions with a calmer layout. A first-time user should see how much they can still spend and what to tap first.

### What did not change

- Money calculations, storage, route names and route params. Nothing in `src/lib/`, `src/storage/` or `src/hooks/` changed.
- Every screen that was reachable from Budgets is still reachable.
- The warm palette, the system font and the shared `useUI` styles.
- The Overview (Home) tab, which still uses the full savings card and the compact monthly card.

### Budgets tab layout

```
Budgets
┌ Status card ─────────────────────┐
│ ‹ December 2026 ›                 │  month arrows, monthly view only
│ ₱4,200 left in your monthly plan  │
│ ████████░░░░                      │
│ ₱5,800 spent of ₱10,000           │
│ [ Edit Monthly Limit ]  primary   │
└───────────────────────────────────┘
Manage
› Category Limits        2 Set
› Spending Plans         Monthly Plan
› Spending Limits        None Yet
› Savings Goals          ₱2,000 of ₱5,000
› Monthly Limit History  3 Months
```

- **Status card.** It shows the limit that applies today, in the same order as before:
  1. An active spending limit (`SpendingLimitCard`, captioned "Weekly Limit · dates").
  2. Otherwise, a selected custom plan (`BudgetPeriodCard`, captioned "Spending Plan · Active · dates").
  3. Otherwise, the monthly view: month picker plus `MonthlyLimitNotice`.
- **One main button per card.** With no limit, the monthly card's main button is **Set a spending limit**. With a limit, it is **Edit Monthly Limit**, **Edit Limit** or **Manage Plan**.
- **Manage rows** use the new `ManageRow`. Rows with ▾ open in place; rows with › open another screen. Each row shows a short summary on the right.
- **Active spending limit.** When one is active, the monthly view (month picker, monthly card, Category Limits row) moves inside the **Spending Limits** row. It drops its own card background and its setup button there, so the screen keeps a single main button.

### Screens opened from Budgets

- **Spending limit** (`src/app/spending-limit.tsx`) is now four steps: Amount, Timeline, Category Limits (optional, with **Skip for Now**), then Review.
  - A 4-part progress bar and "Step N of 4" show where you are.
  - Each step checks only its own fields; Save still runs the original checks.
  - Existing limits open on Review. **Edit** beside a section opens that step, and **Done** returns to Review.
  - Header Back and Android hardware Back go to the previous step. From an existing limit's Review, they leave the screen.
  - The save payload is unchanged.
- **Monthly limit** (`src/components/monthly-limit-form.tsx`):
  - The month and the title "Monthly Limit" come first, then the amount field.
  - Spent and remaining now fit on one line. The "Show on expense form" switch comes after that.
- **Category limits** (`src/components/category-limit-form.tsx`):
  - The month's totals (Monthly Limit, Everything Else) and the saved category limits are shown first.
  - **Add Category Limit** opens the category chips and amount in a `CenteredPopup`. **Edit Allocation** opens the same popup, filled in.
- **Spending plan card** (`budget-period-card.tsx`) uses the shared progress bar. Its caption now starts with "Spending Plan".

### Components

| Component | Change |
|---|---|
| `manage-row.tsx` | **New.** Tappable row with title, summary and chevron. Has `accessibilityRole="button"`; `expanded` is announced only for rows that open in place. Callers render children only while expanded. |
| `header-delete-button.tsx` | **New.** Round trash button, previously copied in two screens. |
| `budget-plans.tsx` | Props changed from `children` to `monthly(nested)` and `categories`. The plan switcher is the **Spending Plans** row. |
| `spending-limits-panel.tsx` | Props changed to `status(nested)` and `manage`. Draws the status card, the **Manage** heading, the rows, and the **Spending Limits** row. |
| `month-picker.tsx` | New `bare` prop: no card wrapper, for use inside the status card. |
| `monthly-limit-notice.tsx` | New `bare` prop for the Budgets card. The bar sits under the headline amount, and the main button is primary. |
| `category-budget-panel.tsx` | With `collapsedInitially`, it renders as the **Category Limits** row. Category bars use the shared `SpendingProgress`. |
| `savings-preview.tsx` | New `row` mode: the **Savings Goals** row. The `compact` and full modes are unchanged. |
| `monthly-limit-history.tsx` | Renders as the **Monthly Limit History** row. |

### Label changes

| Before | After |
|---|---|
| Switch Plan / Close Plan List | **Spending Plans** row |
| History and saved limits / Hide saved limits | **Spending Limits** row |
| New spending limit | New Spending Limit (inside the Spending Limits row) |
| Category limits / Hide category limits | **Category Limits** row |
| Hide Monthly History | Monthly Limit History row (closes on tap) |
| Edit limit / View spending limits | Edit Limit / View Spending Limits |
| {cadence} limit (heading) | {cadence} Limit · dates (caption) |
| Set a spending limit (screen title) | Step titles, then "Review Your Limit" or "Edit Spending Limit" |
| Apply category limit | Add Category Limit |
| Save limit | Save Limit |
| Spending Limits (monthly screen title) | Monthly Limit |
| Change timeline | Use a Different Timeline |
| `?` between dates, "Deleting?" | `–` and "Deleting…" (character bugs fixed) |

"Set a spending limit" stays the same on the button. The checks require that exact text and require it to be primary.

### Checks

- **Updated:**
  - `budgets-ui.cjs` reads slot props and mocks `manage-row`. It adds checks for the savings and category row summaries, collapsed content and row accessibility.
  - `budget-timeline-ui.cjs` drives the Spending Plans row through slot props.
  - `category-ui.cjs` opens the popup first and checks that the picker starts closed.
  - `theme-ui.cjs` and `monthly-limit-card-ui.cjs` only add mocks.
- **New:** `spending-limit-steps-ui.cjs` covers the step order, the amount check, Back between steps, review edits with Done, hardware Back, existing limits opening on Review, and an unchanged save payload.

### Verification on 2026-12-08

- `npm test` passed (62 check scripts), as did `npx tsc --noEmit` and `npx expo lint`.
- Android Expo Go on the `Bulsa_API_36` emulator, with existing emulator data and nothing saved:
  - Budgets with an active monthly spending limit showed the status card and the Manage rows.
  - Opening **Spending Limits** showed the nested monthly view with no second main button.
  - **Edit Limit** opened Review. **Edit** next to Timeline opened step 2 with **Done**.
  - Hardware Back went step → Review → Budgets.
- This was an Expo Go preview. It is not APK or physical-device QA.

### Still open

- Not yet seen natively:
  - New-limit steps 1–3.
  - The Category Limits popup.
  - The custom-plan status card.
  - Dark mode.
  - 200% text.
  - TalkBack.
- First-time user walkthrough (`docs/budgets-first-time-user-test.md`) not run.
- Not redesigned: the Savings screens and `budget-period.tsx`. They kept their layout.
- Card padding is still mixed (16/18/20). No spacing tokens were added.
- No APK built from this branch.

### Rules for future Budgets work

1. **Main button.** Keep one primary button in the status card. Anything else goes in a Manage row.
2. **New features.** Add each new Budgets feature as a `ManageRow` or inside an existing row. Do not add stacked buttons under the card.
3. **Manage row children.** Render a row's children only while it is expanded. The checks rely on collapsed rows having no content.
4. **Progress bars.** Use `SpendingProgress` from `monthly-limit-notice.tsx` for spending bars. Do not copy the bar inline.
5. **Button labels.** Use Title Case for button and row labels and sentence case for explanations. These are the rules in `docs/bulsa-video-design-rules.md`.
6. **New imports.** When a component gains an import, add a mock for it in the checks that load that file.
