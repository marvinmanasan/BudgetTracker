# Architecture

How Bulsa is built, and why. For tables and columns, see [data model](data-model.md). For past choices, see [decisions](decisions.md).

## Summary

Bulsa is an Expo (SDK 58) React Native app written in TypeScript. It targets Android. All data lives on the phone in SQLite. There is no server, no account and no network use for records.

## Folder map

| Folder | What lives there |
|---|---|
| `src/app/` | Screens. Expo Router turns each file into a route. `(tabs)/` holds Overview (`index.tsx`), Wallets, Budgets and Activity. |
| `src/components/` | Reusable UI: forms, review popups, pickers, cards, the tab bar. |
| `src/hooks/` | React state over storage: `use-ledger`, `use-monthly-limit`, `use-savings`, `use-transaction-undo`, `use-bulsa-theme`. |
| `src/lib/` | Pure logic: money parsing, balances, activity order, budgets, backup parsing, validation. No React and no SQLite. |
| `src/storage/` | SQLite reads and writes, and schema migrations (`database.ts`). |
| `src/services/` | Phone features: backup files, restore safety copies, App Lock, sounds and vibration, the home screen widget and bill notifications. |
| `src/constants/` | Colors, motion timings, sound settings, the privacy policy text and the licence list. |
| `src/types/` | Shared TypeScript types for wallets and records. |
| `modules/bulsa-privacy/` | Small Kotlin Expo module that blanks the recent-apps preview while App Lock is on, and colors Android's Back, Home and Recents buttons for the look. Not in Expo Go. |
| `modules/bulsa-backup/` | Small Kotlin Expo module that opens Android's "create file" picker for saving backups. |
| `modules/bulsa-sound/` | Small Kotlin Expo module that reads the ringer mode, so sounds stay quiet in Vibrate and Silent. |
| `modules/bulsa-shortcuts/` | Small Kotlin Expo module for the two shortcuts on the app icon. Not in Expo Go. |
| `modules/bulsa-widget/` | Kotlin Expo module for the home screen widget, and the service that runs a tap without a screen. Not in Expo Go. |
| `modules/bulsa-notices/` | Kotlin Expo module that schedules the bill notifications, and sets them again after a restart. Not in Expo Go. |
| `index.js` | The entry file. It registers the widget's task before Expo Router starts. |
| `checks/` | Plain Node test scripts. |
| `scripts/` | Emulator commands for Windows, and generators for the sounds and the licence list. |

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
  - `bulsa-settings.db` holds display preferences (name, appearance, intro status, wallet order, last used wallets, limit preview on the expense form, sound profile and style, sound and vibration switches, App Lock, backup reminder dates, theme, hidden amounts, the two Overview switches, early warnings and the ones already shown, pocket fabrics, the last month wrap opened, whether the update cards were seen, Total Budget in a pocket or on a card, the size, phone reminders for bills, and the quick adds that were offered and not wanted). Kept apart so resets and restores never touch them.
- Every database call goes through `withDatabase()` in `src/storage/database.ts`. It runs calls one at a time per file. A write runs inside one transaction, so it saves fully or not at all.
- The ledger reader normalizes and validates each transaction in one pass. Keep the field list in sync with the SELECT and the saved transaction snapshot. Transfer review compares serialized records, so field order matters.
- Migrations use `PRAGMA user_version`. Each step runs in a transaction. The app refuses to open a database newer than it knows (currently version 19).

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

1. Export: read all financial tables, write version 11 JSON (`src/lib/backup.ts`), save through the Kotlin picker or the share sheet.
2. Import: size check (10 MB), strict parse with an allowlist of tables and columns, versions 1 through 10 accepted. Parsing and restore each pass the input to `assignLegacyTransactionsToCash`, which validates a fresh snapshot before use and validates it again if legacy records change.
3. Review: show current and incoming counts. User types `RESTORE`.
4. Safety copy: write current records to `Bulsa-Before-Restore-*.json` in app storage (`src/services/restore-safety.ts`). If this fails, nothing is replaced. After a restore that worked, `deleteOldSafetyCopies` keeps the newest 3 readable copies.
5. Replace all financial tables in one transaction, then read them back and compare. On any mismatch, nothing is replaced.

## Screen sizes and text scale

Every screen is designed for a width of 411 dp. `FitRoot` lays the whole app out on window ÷ scale and draws it at that scale with one transform. The scale is width ÷ 411, from 0.86 to 1.1. Tablets keep 1, and large text (over 1.3×) is never made smaller. The setting Size can fix it. Within that space, screens still adapt to the width and the phone font setting (`fontScale`):

| Piece | Role |
|---|---|
| `src/lib/fit.ts` | Pure functions, tested in `checks/fit.cjs`: `fitScale` and `readableText`, which keeps small text at 12 dp or more. |
| `src/hooks/use-fit.tsx` | `FitRoot` at the root and `FitView` in every Modal, which is a window of its own. `useWindow`, `SafeArea` and `KeyboardRoom` give the window, its insets and the keyboard in the space of the app. |
| `src/lib/responsive.ts` | Pure functions, tested in `checks/responsive.cjs`: `screenPadding`, `contentWidth`, `estimateTextWidth`, `longestWord`, `fitColumns`, `columnWidth`, `chipColumns`, `chipIconSize`, `shouldStack` and `popupContentWidth`, the room inside `CenteredPopup`. |
| `src/hooks/use-responsive.ts` | `useResponsive()` returns `width`, `fontScale`, `compact` (below 380 dp), `screenPadding` and `contentWidth`. |
| `src/components/bulsa-symbol.tsx` | `BulsaSymbol`, an icon whose frame grows with the font setting on Android so it is never clipped. |

Rules for new UI:

- A changed `flexBasis` or `flex` keeps its first value, because React Native's Yoga caches it (`computedFlexBasis`). A size that follows the width goes in `width` or `height`. `checks/fit.cjs` looks for this.
- Items that share a row take their width from `columnWidth`, which stays a hair under the row. `wholePixels` keeps the page itself a whole number of pixels.
- Use `useWindow`, not `useWindowDimensions`, `SafeArea`, not `SafeAreaView`, and `KeyboardRoom`, not `KeyboardAvoidingView`. Divide `pageX`, `pageY` and `measureInWindow` by `useFitScale()`.
- Keep text at its design size and let the scale do the rest. For text under 14, use `useReadable`. Only large money figures may use `adjustsFontSizeToFit` with `numberOfLines={1}` and `minimumFontScale={0.5}`.
- Decide columns and stacking from the available width and `fontScale` with the helpers above, not with fixed thresholds such as `width >= 360`.
- Words must never split. Size columns so the longest word fits. When exact width matters, measure with `onLayout`, as the category chips and the tab bar do.
- Use `BulsaSymbol` instead of `SymbolView` for icons.
- Test at 360 dp (Oppo A16: `adb shell wm size 720x1600` and `adb shell wm density 320`), at 320 dp and at the default size. Use font scales 1.0, 1.3 and 2.0 (`adb shell settings put system font_scale 1.3`), then reset with `wm size reset`, `wm density reset` and `font_scale 1.0`.

## Shared data and navigation (2026-12)

| Piece | File | What it does |
|---|---|---|
| Shared store | `src/hooks/shared-store.ts` | One copy per data type (ledger, savings, limits, plans, monthly limits, category plan, choices). `loaded` is tracked apart from `data` (a read can be null). `refreshAllSharedData()` after restore, reset, undo and category changes. |
| Instant updates | `src/hooks/ledger-store.ts`, `put` in `shared-store.ts` | After a committed add, edit, delete or Undo of an income or expense, `showSavedLedger` shows the ledger the save returned. It is built from the snapshot the save already read and equals a fresh `getLedger()`. `put` ignores older reads still running and leaves the copy stale, so an idle read checks it against the database. |
| Slide before redraw | `afterClosing` in `src/hooks/ledger-store.ts` | A form that closes after its save starts its closing slide first. The saved records show one frame later. |
| Colors alone | `useBulsaLook` in `src/hooks/use-bulsa-theme.tsx` | The colors and whether they are dark. Use it in parts that need no other setting, so a saved setting does not redraw them. `useBulsaTheme` also gives the settings. |
| Exact totals | `src/lib/exact-sum.ts` | Adds centavos as plain numbers while the sum is exact, and as BigInt only beyond that. |
| Change counter | `src/storage/data-version.ts`, `withDatabase` in `database.ts` | Goes up only when SQLite's `total_changes()` moves (a real row change). |
| Screen hook | `src/hooks/shared-data.ts` | `useSharedResource`: shows the copy at once; on focus, after the next frame, re-reads only if the counter moved since the copy was read (`refreshIfStale`). Identical results never notify screens. `loading` only on the first read; `staleError` for a failed quiet refresh. |
| Preload | `src/hooks/preload-app-data.ts`, `src/app/_layout.tsx` | Reads everything at start; the splash stays up until done (max 3 s). Tabs use `lazy: false` (all drawn at start) and `freezeOnBlur` (hidden tabs never redraw). |
| Safe router | `src/hooks/use-safe-router.ts`, `src/app/_layout.tsx` | One tap opens one screen. A tap claims a lock that frees as soon as the navigation state changes (root layout listener) or after a 400 ms fallback when nothing changes; a screen that is no longer focused cannot navigate. No fixed wait after each navigation. `goToTab` returns to the existing tab bar (`dismissTo`) instead of stacking a copy. |
| Saved message | `src/components/saved-toast.tsx` | `showSavedMessage()`; host in the root layout, above the tab bar. |
| Discard guard | `src/hooks/use-discard-guard.tsx` | `usePreventRemove` + "Discard changes?" on any exit; `allowLeave()` after a save. |
| Confirm popup | `src/components/confirm-popup.tsx` | The one confirmation style (no native alerts). |
| Work behind the lock | `src/services/app-lock.ts`, `src/components/app-lock.tsx` | A popup is its own Android window and would sit above the lock. Code that opens one after leaving Bulsa (such as the file picker) first awaits `whenRecordsShown()`. |
| Ledger balances | `src/hooks/use-ledger.ts` | Balances are worked out once per shared ledger copy (WeakMap cache) and shared by every screen, instead of once per screen. |
| Feedback | `src/services/feedback.ts`, `assets/sounds/`, `scripts/generate-sounds.cjs` | The root layout supplies the saved sound profile and the independent Sounds and Vibration switches. Shared controls and text inputs request short sound cues. Confirmed saves and errors request outcome feedback. One active sound limits overlap, and an outcome can interrupt an interaction cue. The app warms up to three common players while JavaScript is idle. Other players load on demand, and all are reused. Sound mixes with music and follows the installed app’s ringer and silent-mode rules. |
| Credits | `src/app/credits.tsx`, `src/constants/licenses.json`, `scripts/generate-licenses.cjs`, `CREDITS.md` | Lists the packages found in the Android bundle source map with licence, copyright lines and full licence texts. Regenerate after dependency changes. |
| Crash and bad links | `src/components/crash-screen.tsx`, `src/app/+not-found.tsx` | A screen that fails to draw shows Try Again instead of closing the app. A bad link into the app shows Page Not Found. |
| Motion | `src/constants/motion.ts`, `src/components/bulsa-tabs.tsx` | Shared timings. Tabs show a pressed look on touch and fade in the selected highlight (160 ms, UI thread); Reanimated skips it when Reduce Motion is on. |
| Wallet activity | `src/components/activity-screen.tsx`, `src/app/wallet-activity.tsx` | The Activity screen as a component; the wallet route is stacked so Back returns to the wallet. |

## Daily features

The Activity tab switches between the list, `period-summary.tsx` and `activity-calendar.tsx`. All three stay built and `ViewBox` shows one of them, so a switch builds nothing. Compare months is its own screen. They use `month-calendar.ts` and `month-compare.ts` for dates and totals. Wallet activity stays in list mode. The list checks for an eligible record before enabling Select and builds the full ID index only in selection mode. Month filters discard whole days before checking individual records. A month-only filter reuses the original sections. Activity keeps saved ordering separate for transactions, transfers and balance changes so IDs can repeat across record types. Opening Filters collects the choices from the full ledger in one pass.

Plain search retains one nonempty result for each immutable list. A longer normalized query can search those matches when it contains the earlier query. A broader or unrelated search starts with the original list. Filters always use the requested scope. A new ledger or wallet list gets its own search results. The weak reference lets the results go when the list is no longer in use.

`src/app/+native-intent.tsx` handles shortcuts while the app is open. `src/services/app-shortcuts.ts` registers the two Android actions through `modules/bulsa-shortcuts/`. The shortcuts carry no amounts. App Lock gates the entry screen. For bills and duplicates, `src/lib/entry-params.ts` fills the draft from saved data and leaves confirmation to the entry form.

`src/storage/database.ts` queues reads and writes together. Only writes need to compare SQLite change counts. A write that changes no rows leaves the shared data version unchanged.


Screens are in `src/app/`, rules without storage or UI in `src/lib/`, and database calls in `src/storage/`.

| Feature | Screens | Rules and saving | What to know |
|---|---|---|---|
| Quick add | `quick-adds.tsx` (editor), chips on Overview | `src/lib/quick-adds.ts`, `src/hooks/use-quick-add.ts`, `src/storage/quick-adds.ts` | The Undo and its message live outside every screen, so they stay when the tab changes. They are separate from the Undo of deleted records. `src/lib/pocket-finds.ts` writes the note in the pocket. |
| Quick add widget | none; `src/components/app-lock.tsx` and Overview only when it must ask | `modules/bulsa-widget/`, `src/services/widget-task.ts`, `src/services/widget.ts` | A tap runs the normal save in a headless task. The service answers `START_NOT_STICKY`, so Android never repeats a tap, and a second tap within 1.5 s is ignored. With App Lock on, or while a chip has a question, `OpenActivity` opens Bulsa, which asks. |
| Offered quick add | card on Overview | `src/lib/quick-suggestion.ts`, `src/components/quick-suggestion-card.tsx` | Offered after the same expense three times in 60 days. |
| Bill notifications | switch in `bills.tsx` | `src/lib/bill-notices.ts`, `src/services/bill-notices.ts`, `src/hooks/phone-extras.ts`, `modules/bulsa-notices/` | Off by default. Inexact alarms at 9:00, so no exact-alarm permission. No amounts, and no names while App Lock is on. |
| Spreadsheet | `backup.tsx` | `src/lib/csv.ts` | A text that starts like a formula gets an apostrophe. |
| Your thread | `thread.tsx` | `src/lib/thread.ts`, `src/hooks/use-thread.ts`, `src/hooks/no-spend-actions.ts`, `src/storage/no-spend.ts`, `src/storage/day-amounts.ts` | Every write that can move a day's amount (bills, bill months, all limits) runs inside `keepFinishedDays` (or `keepPaidDays`, for saved expenses that may have paid a bill), which saves the old amount of finished days in the same transaction. `sharedThreadIndex` goes through the records once per copy of them. Every screen, the patches and the month wrap use that result. Within that snapshot, bill totals can be reused for the same limit window until a bill starts or ends. The cached date range works in both directions. |
| Until sahod | `payday.tsx`, `payday-setup.tsx` | `src/lib/payday.ts`, `src/hooks/use-payday.ts`, `src/storage/payday.ts` | `amountPerDay` holds the rule. Budgets and the payday screen share one result, so they show the same numbers. |
| Month wrap | `month-wrap.tsx` | `src/lib/month-wrap.ts`, `src/services/share-picture.ts` | `wrapLines` leaves out the amounts while they are hidden. The picture is taken from what is drawn, and its file is deleted a minute after the share sheet closes. |
| Patches and fabrics | `patches.tsx`, Patches and fabrics in Budgets | `src/lib/patches.ts`, `src/hooks/patch-check.ts`, `src/hooks/use-patches.ts`, `src/storage/patches.ts` | `startPatchCheck` looks for new patches when the phone is idle, and never while a quick add can still be undone. |
| Alkansya and 52-week ipon | `savings.tsx` | `src/lib/alkansya.ts`, `src/lib/ipon.ts`, `src/hooks/savings-undo.ts`, `src/storage/savings.ts` | One save at a time. Undo covers only the newest coin or week. Open and finished goals use the same checked totals for each savings snapshot. |
| Bills | `bills.tsx`, `bill.tsx`, `bill-sheet.tsx` | `src/lib/bills.ts`, `src/storage/bills.ts`, `src/hooks/use-bills.ts` | Monthly schedules and exceptions are separate from expenses. The display total uses BigInt only when the sum exceeds the safe integer range. Both monthly scans stop at the last supported month. Overview and Budgets share the computed list. Upcoming also exposes the first scheduled occurrence for editing outside the payment window. Only payments in the window contribute to its total. |
| Warnings | `limit-warnings.tsx`, `low-balance.tsx` | `src/lib/limit-warnings.ts`, `src/hooks/limit-warnings.ts` | Checks threshold crossings in integer centavos after an expense. |
| What's New | `whats-new.tsx`, update card on Overview | `NEWEST`, `NEW_IN_3_1` and `NEW_IN_3_0` in `whats-new.tsx` | Update the list for each version with new features. |

## Shared UI kit (2026-12 redesign)

| Piece | Role |
|---|---|
| `src/components/bulsa-ui.tsx` | `Chip` (choice / value / add), `ChipGrid` (equal-width, measured, adaptive columns), `SegmentedControl` (one row; icons above labels when tight; grid last), `AmountCard`, `ListRow` (optional `subtitle`), `IconTile`, `InfoHint`, `DateChip`, `ChangeAmounts` (wrapping before → after with an arrow icon), `walletIcon` (by name), `walletIdIcon` (by id, as on the Wallets tab), `Icons` |
| `src/components/motion-views.tsx` | The kit's moving parts: `ProgressFill`, `SegmentHighlight`. Still when a screen opens, move only on a new value (`Motion.value`), follow Reduce Motion |
| `TotalBudgetCard` (in `bulsa-ui.tsx`) | The Total Budget card used before 3.0.0. No screen uses it now, because the pocket replaced it: original size and padding plus wallet icon; `action` and `accessory` slots; the action moves under the amount when text is above 1.3× or the width is under 340 dp |
| `src/components/bulsa-screen.tsx` | `footer` prop: the one pinned primary action |
| `src/components/centered-popup.tsx` | `plain`: white review card without the Back row |
| `src/lib/category-icons.ts` | Preset icons, the 20 earlier ready-made icons (kept for saved categories), emoji rules (`isEmoji`, `pickEmoji`), `categorySymbol` (own-key lookup) |
| `src/constants/bulsa.ts` | `THEME_COLORS`: the light and dark colors of each look. Never write a color in a screen; `accent` is for marks and links, `primary` and `onPrimary` for main buttons |
| `src/constants/type.ts`, `fonts.ts` | `displayText(colors, size, lineHeight)`: titles, headings and money of 20 px or more in the look's font. `headingText` is a section heading, with a taller line for large text. Never add `fontWeight` to either, because Android then draws a fake bold. `liftHeading` moves Familjen Grotesk headings up 2 px, except on a shared baseline |
| `src/hooks/use-bulsa-theme.tsx` | Gives screens the colors and font of the saved look (`themeStyle`) and Light/Dark choice in one object, so a new look needs one redraw |
| `src/components/theme-picker.tsx` | `ThemePicker`: the three look cards in Settings and in the card for people who update |
| `src/constants/shape.ts`, `raised.ts` | Corners and shadows, the same in every look: one soft black shadow on light looks, an edge on dark ones |
| `src/components/screen-top.tsx`, `src/hooks/use-tab-bar-space.ts` | The header of inner screens; the room every tab keeps for the floating bar |
| `src/components/total-card.tsx`, `wallet-bar.tsx`, `src/lib/wallet-shares.ts` | Total Budget on a card, with the share of each wallet |
| `src/components/bills.tsx`, `capiz-art.tsx` | The bills of the pocket, and the shell of Capiz |
| `src/components/pocket.tsx`, `src/constants/fabrics.ts` | The Total Budget pocket: a still face, with the bills and the note paper behind its lip. `pocketLook()` gives the colors of a theme and fabric |
| `src/components/stitches.tsx` | Stitches, stars and `SewnBar` |
| `src/hooks/daily-store.ts` | Shared copies of quick adds, no-spend days, payday, patches, bills, low amounts and kept daily amounts, read behind the splash screen |
| `src/hooks/money-privacy.ts`, `src/hooks/money-moved.ts` | The hide switch, and the one-time bill after a saved record. Both sit outside the settings so a tap redraws only the amounts |
| `src/components/emoji-glyph.tsx` | `EmojiGlyph`: an emoji in one color, using the bundled Noto Emoji font. `BulsaSymbol` draws it when a symbol has `emoji` |
| `src/hooks/use-category-icons.ts` | Loads custom categories' icons on focus; `symbolFor(name)` |
| `src/lib/preferences.ts` | Optional remembered wallets: `lastExpenseWalletId`, `lastIncomeWalletId`, `lastTransferFromId`, `lastTransferToId` |

Data: schema v14 adds `custom_choices.icon` (nullable). Backup format v6 includes it, and v1–v5 files restore with `icon: null`. Schema v15 adds `custom_choices.previousNames`, and backup format v7 includes it. Schema v16 and backup format v8 add the daily features. Schema v17 and backup format v9 add bills, monthly exceptions, wallet thresholds and the ninth patch. Schema v18 and backup format v10 add the daily amounts that finished days keep. Schema v19 and backup format v11 add the plan of the 52-week ipon (see [data model](data-model.md)).

## Platforms

- `app.config.js` adds build settings to `app.json`. APKs contain ARM code only, unless `BULSA_ALL_ARCHS=1` is set, as the `emulator` profile does.
- Android is the only shipped target. APKs are built with GitHub Actions (branch `github-apk-build`) or EAS (`eas.json`, `preview` profile). See [contributing](../CONTRIBUTING.md#release).
- Files ending in `.android.tsx` or `.web.tsx` swap in per platform.
- The web build is a development preview. Backup and restore are disabled there.
- Expo Go can preview Bulsa and uses a folder picker for saving Android backups. A development build is needed to test Bulsa's custom backup file picker. See the [emulator guide](emulator-scripts.md).
