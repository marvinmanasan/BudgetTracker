# Decision log

Short records of choices that shape Bulsa. Add new entries at the top. Format: decision, why, date or version.

## The app is drawn to the width of the phone (3.2.0)

The owner wanted small phones to look like large ones. Everything is scaled together at the root, so 2,300 sizes in the code stay as designed. This changes the choice of December 10, 2026 below ("text follows the phone font setting"), which kept every text at its size. What was right about it stays: the phone's text size still works without a cap, small text is never drawn under 12 dp, large text turns the shrinking off, and Comfortable brings the old sizes back.

## Our own widget and bill reminders, without a package (3.2.0)

Both need a few lines of Android code. A notification package would add push parts that Bulsa never uses. The widget has no save code of its own: it runs the same JavaScript as a tap in Bulsa, so there is one place that decides about money.

## Activity keeps its three views built (3.1.1)

List, Summary and Calendar stay on the screen together, and only one is seen, touched and read out. Building a view at each switch dropped frames on the owner's phone. The price is some memory while Activity is open. Hidden views are transparent and not `display: none`, because the list would then build its rows again.

## Expenses and income are on Overview again

3.1.0 moved the totals by day, week, month and year from Overview to Activity to make Overview shorter. The owner missed them there. Overview now shows the totals only, under the limit card. Categories, Compare months and the other links stay in Activity's Summary. Each place keeps its own dates, so looking back in one never changes the other. Expenses come first, on the left, in both.

## Finished days keep their star (3.1.0)

A star compares a day's spending with the amount that day had. Recalculating the past after a bill or limit edit took away stars that were already earned. The owner chose that a change counts from that day on. Bulsa saves the old amount only for days that a change would have moved, and not a verdict, so an expense added late still counts. *(December 30, 2026)*

## Keep bills separate from wallet movements (3.1.0)

A bill tracks a due date and a payment for each month. Linking a recorded expense only marks that month paid. A new payment goes through expense review and confirmation. This lets someone record groceries or rent first and match the bill later without spending twice.

## Three safety copies, and questions before losing a limit (December 24, 2026)

- After a restore that worked, Bulsa keeps the newest 3 readable safety copies and deletes older ones. The privacy policy says so.
- A new recurring limit that starts the same day as the saved one replaces it. Bulsa asks first.
- **Remove** on a monthly category limit acts at once and shows Undo, instead of asking first.

## Keyboard emojis replace the icon list (December 24, 2026)

Custom categories take any emoji from the phone's keyboard instead of one of 20 ready-made icons. Emojis are drawn in one color with the bundled Noto Emoji font, so they match the other icons in Light and Dark. Icons picked earlier stay.

## App Lock uses the phone's own check (December 24, 2026)

Bulsa stores no password, so there is nothing to forget. If the phone's screen lock is removed, Bulsa opens without asking, because the owner could otherwise never reach the records. The recent-apps preview is hidden by a small local module. `expo-screen-capture` was not used, because it adds permissions Bulsa does not need.

## No spending chart on Overview (December 24, 2026)

A chart for Week, Month and Year was tried and removed. The owner found that it did not fit the app. Category spending stays on Activity.

## A renamed category keeps its limit (December 22, 2026)

Records still keep the name they were saved with. The category now remembers its previous names, so a limit follows the rename and old spending still counts toward it. Rewriting old records was rejected because it changes history. Limits for finished periods keep the old name.

## Android backup is off and APKs are ARM only (December 22, 2026)

Bulsa promises that records stay on the phone, but Android could copy them to the owner's Google account. `allowBackup` is now false. The cost: a new phone needs a Bulsa backup file. x86 code was about half of the APK and only emulators use it, so it moved to a separate `emulator` build profile.

## Refined, non-melodic sound theme (December 19, 2026)

Interaction cues are short, soft, mostly unpitched ticks, like a quality switch or a felt key. Only the outcomes carry tone: one gentle chime for success and two muted knocks for error. No cue plays a melody. Why: the owner found the previous pitched beeps and jingles game-like, and wanted Bulsa to sound classy and professional. Sounds stay generated from math in `scripts/generate-sounds.cjs`, with no recordings or sound packs, to keep them original and licence-clean. The original sounds stay available as the Classic sound style; Refined is the default for everyone, including upgrades.

## Sound profiles and cue priority (December 18, 2026)

New installs start on Balanced. Existing users with Sounds enabled move to Immersive when their settings have no profile. Existing users with Sounds disabled keep that choice and start with Balanced selected. Each saved profile persists. This replaces the December 15 outcomes-only default.

Minimal plays save and error sounds. Balanced adds control cues. Immersive adds typing. Sounds and Vibration remain independent, and scrolling stays quiet. An outcome can interrupt a control cue. Rapid edits can skip a sound so stale cues never play late.

## No pull-to-refresh or loading skeletons for now (December 15, 2026)

Screens already show the shared copy at once. They re-read when they gain focus and the data changed, and show Try Again when a read fails. Data is preloaded behind the splash. Pull-to-refresh and skeletons would add code for states users rarely see. Revisit if phone testing shows visible loading.

## Tab icons are kept (December 15, 2026)

Codex made the four tab icons for Bulsa. The owner confirmed this and chose to keep them. `CREDITS.md` records their origin.

## Sound and vibration: on by default, quiet by design (December 15, 2026)

- Sounds play only when a save works or fails. Choices (tabs, segments) only vibrate, because a sound on every tap gets tiring.
- Sounds mix with other audio instead of pausing music, never play in the background, and skip repeats within 250 ms.
- No microphone, recording or background-audio permission is requested.
- Every sound is generated from code in the repository (`scripts/generate-sounds.cjs`), so its origin is provable.
- New packages and assets must be free, open-source and credited. Anything with no licence or a paid licence is not added. `CREDITS.md` and Settings → Credits and Licenses list what ships.

## Navigation guard frees on navigation, not on a timer (December 15, 2026)

The double-tap guard no longer waits a fixed 700 ms after every navigation. It frees as soon as the navigation state changes, and a screen that is no longer focused cannot navigate. A duplicate screen is still impossible, and the next screen responds at once. A 400 ms fallback covers navigations that change nothing.

## Money uses normal digit spacing; before → after is split into parts

Money and dates no longer use tabular (fixed-width) digits. On the user's Oppo A16 font they made "." and "," as wide as a digit, so "₱862.08" read as "₱862 . 08". The shared `ChangeAmounts` draws before, an arrow icon and after as separate pieces in a wrapping row. One nested Text was measured narrower than the phone font drew it, which hid the new amount. (December 11–12, 2026)

## Delete sits in the header, behind a confirm popup

Edit screens that can delete (spending limit, monthly limit, savings goal, legacy plan, wallet details) show a round trash button beside Back, only when delete is allowed. It opens a white popup with a destructive "Delete …" and a "Keep …" button. A greyed-out delete link at the bottom was rejected after review, because the user wanted it consistent with the other forms. (December 12, 2026)

## Preloaded data and app flows (December 13, 2026)

- **Show the last copy, refresh quietly.** Every screen reads one shared copy of the data, loaded once at app start. Tabs and forms show it at once; a quiet refresh follows on focus. Money stays safe because every save still re-checks storage (stale reviews ask for a refresh).
- **Back follows Android.** Back from a tab goes to Overview, and from Overview it exits. Kept on purpose (Android's start-destination rule), not tab history.
- **Return where you started.** After a save, go back to the screen the user came from with a short message, instead of jumping to Activity. Jumping with `replace('/activity')` had stacked a second copy of the whole tab bar.
- **One tap, one screen;** a discard prompt on every form with typed changes; one confirmation popup style and one label pattern (Delete X / Keep X, Keep Editing, Discard Changes).
- **Monthly "Set" opens the Monthly Limit screen;** category limit edits stay on Category limits; "Show on expense form" saves with the form.

## Next redesign round: decisions from the draft review

Drafts for the remaining old screens (canvas rows 8–10) keep the original wording.
- Reset Selected Data drops the typed RESET step and uses one Delete / Keep confirm popup. Its main button stays "Preview Selection".
- Restore keeps typing RESTORE, because it replaces every record.
- Hidden wallets get a one-tap Restore chip.
- Arrange keeps drag handles.
- Edit Expense/Income gets no delete button; delete stays on the record page.
- List popups become white popups without a Back row.
- The legacy plan editor gets only a light restyle.
(December 12, 2026)

Test build 14 (2.0.0) was tested on the phone and approved by the user before rows 8–10 were built. The first public release of the redesign is 2.0.0, Android build 16 (build 15 was a 2.1.0-labelled test build; the user chose 2.0.0 for the release). Reset's review and confirm are one popup, as drawn. Its record-type chips announce as checkboxes, because several can be picked.

## Layout adapts; text follows the phone font setting

Bulsa keeps its design text sizes on every phone and respects the phone font setting without a cap, as Android and iOS accessibility guidance and WCAG 1.4.4 recommend. Small screens or large text change the layout instead: 16 dp side padding below 380 dp, fewer chip columns, stacked rows, and a 2×2 period selector. Only large money figures may shrink to stay on one line, never below 50% and never cut off. Words in labels are never split. Shrinking all text with the screen size was rejected because it makes text hard to read on small phones. (December 10, 2026)

## Review follow-ups for the redesign

- **A transfer fee can be deleted on its own.** It is an ordinary expense, so it can be removed without deleting the transfer. This is unchanged from before.
- **Saving a monthly limit checks it hasn't changed.** If the limit was changed elsewhere after the form opened, saving stops with "This limit changed. Reopen it before saving." Deleting already worked this way.
- **Back asks only when something changed.** In a spending limit, Back from an edit started on Review returns silently when nothing changed. When something did change, it asks "Discard changes?" first.

The user asked for the recommended practice on the last two. (December 11, 2026)

## One kit, three chip kinds, fewer inputs

Redesigned screens share `src/components/bulsa-ui.tsx`, so they look and behave the same:

- **Chips.** Every chip is one of three kinds: choice, value or add.
- **Screen layout.** Each screen has one pinned primary button and at most one short hint.
- **Optional fields.** Fee, note and date stay hidden behind chips.
- **Fewer inputs.**
  - When only one wallet qualifies, it is picked.
  - Transfers and entries remember the last wallet or pair.
  - Reasons are tap-to-choose.
  - Custom-date limits end at month end.
- **Category icons.** Custom categories may pick one of 20 icons. With no pick they use the tag icon.

The user approved these from drafts and asked that every screen adapt to phone size and font setting. (December 11, 2026)

## Adjust sets the whole Total Budget

The Adjust button on the Total Budget card takes a target for the combined total. A single wallet can take the difference, or the user can split it manually across several included wallets. This lets the user decide which balances carry the correction. Adjust Balance inside an individual wallet remains available for correcting that wallet directly. (December 10, 2026)

## Review defines which category limits are saved

Save uses the category limits shown on Review so a draft left in the editor after Back cannot be saved by surprise. (December 10, 2026)

## 1.2.5 QA fixes keep the design

The 1.2.5 audit suggested always showing the Spending Plans row and a stacked before/after layout in the Total Budget review. Both would change the design, so the user chose smaller fixes. The Custom Dates shortcut sits inside the existing Spending Limits row when no custom plan exists. The review keeps its before → after arrows and only changes wording. *(Dec 2026)*

## Budgets keeps its content while refreshing

Returning to Budgets used to show "Reading your records…" and close every open row, so old figures were never on screen. The user preferred a calmer tab. Now a refresh keeps the current content, and the new figures replace it when the read finishes. These cases still hide old figures: the first read, switching months, and a failed refresh. *(Dec 2026)*

## Budgets shows one status card, then tiles

The old Budgets tab stacked about nine sections with buttons of equal weight, so new users could not tell where to start. The tab now answers "how much can I still spend?" first, with one main button, and moves everything else into tappable rows. Heavy forms are split into steps. Only layout and wording changed: money, storage and routes did not. Details in [changes.md](changes.md). *(Dec 2026)*

The list was called Manage, and people did not find Alkansya or category limits in it. Since 3.1.0 each main feature has a tile under the status card, and the list holds spending limits only. *(December 30, 2026)*

## Only public guides go in `docs/`

`.gitignore` keeps `docs/*` local except listed public docs. Planning notes and QA material stay private. Add a `!/docs/<file>.md` line for each new public doc. *(Dec 2026)*

## Old records keep what they were saved with

Records keep their original category names and payment methods. Records saved before times were tracked show "Time not saved". Migrations never invent data. *(1.2.3)*

## Transfer fees are expenses

A transfer fee is saved as a separate `Transfer Fee` expense from the source wallet. Fees are real spending, so they count in monthly and category limits. The transfer itself stays neutral. *(1.2.4)*

## Cash replaced "General"

Entries without a wallet used to sit in a virtual General wallet. It was hard to reason about, so schema 8 moved them to Cash (schema 10 repairs any left over). Cash is the default wallet: always first, cannot be renamed or deleted. *(1.2.3)*

## Custom spending plans cannot overlap

Overlapping plans would make "how much is left" unclear. Plans have inclusive dates and cannot overlap. Category limits stay monthly to keep the model simple. *(1.2.0)*

## Restore replaces, never merges

Merging two record sets can double-count money. Restore replaces all financial records in one transaction, after a review, a typed `RESTORE`, and a safety copy of current records. Display settings stay separate. *(before 1.1.0)*

## Review before every money change

Wrong entries are the main risk in a manual tracker. Money changes show their effect on balances first. Edits, deletes, adjustments and resets are refused if records changed since the review. *(early design)*

Three changes save without a review since 3.0.0: a quick add, an alkansya coin and an ipon week. Each is a fixed amount shown on its button, saves in one tap, and has Undo for 5 seconds. With a review they would lose their point. The full forms still have one. *(December 24, 2026)*

## One layout for three themes (2026-12-31)

The owner approved 90 drawings with Capiz as a third theme and wants the same sizes, gaps and positions in all three. A theme changes only color, material and title font, so a screen never checks which one is on. The shadow follows a video the owner liked, a single black layer at 8%, but falls straight down like the light on the stitches. Live blur was left out because it can be slow on Android. The bills carry a peso sign and no number or face, so they are not a copy of real money.

## Two themes, approved as drawings

The owner approved every 3.0.0 screen as a drawing and wants the app to match it 1 to 1. Stitched leather is the default and Denim pocket the second theme. A flat third theme was dropped. Gold on the Banig fabric is a little darker than drawn, because white text on the drawn gold was not readable (2.3:1). *(December 25, 2026)*

Denim's main buttons, chosen rows and progress bars were copper brown and orange in the drawings. The owner found the brown wrong for a denim look, so they are denim blue now. A chosen category is blue too, instead of a tint of its icon's color. Orange stays for the thread, rivets and the icons on the pocket. *(December 25, 2026)*

## Money in integer centavos

Floating-point pesos give rounding errors. All money is stored and computed as whole centavos, and only formatted for display. *(early design)*

## Offline, on-device SQLite

The app holds personal financial records. Keeping them on the phone avoids accounts, servers and data leaks. The cost: no sync and no cloud backup, so backup export matters. *(early design)*
