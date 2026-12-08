# Change log

A running record of changes to Bulsa: what changed, why, how it was checked, and what is still open. Read this before changing a screen listed here. Add new entries at the top, using the same headings.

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
