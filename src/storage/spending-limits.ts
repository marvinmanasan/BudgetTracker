import type { SQLiteDatabase } from 'expo-sqlite';
import { localDate } from '../lib/validation';
import { withDatabase } from './database';
import { keepFinishedDays } from './day-amounts';
import { limitWindow, shiftLimitDate, validateSpendingLimit, type LimitCadence, type SpendingLimit } from '../lib/spending-limits';

export function getSpendingLimits(name = 'bulsa.db') {
  return withDatabase(name, db => db.getAllAsync<SpendingLimit>('SELECT * FROM spending_limits ORDER BY startDate DESC, id'));
}

/** The saved recurring limit that saving this draft would delete, other than the one being edited. */
export function limitReplacedBy(draft: SpendingLimit, expected?: SpendingLimit, name = 'bulsa.db') {
  return withDatabase(name, async db => draft.cadence === 'Custom' || expected?.id === draft.id ? undefined
    : sameStart(db, await withEffectiveStart(db, draft), expected));
}

/**
 * `approvedId` is the limit the user agreed to replace, or null for none. With it, a save that
 * would delete any other limit is refused. Without it, nothing is asked.
 */
export async function saveSpendingLimit(draft: SpendingLimit, expected?: SpendingLimit, name = 'bulsa.db', approvedId?: string | null, today = localDate()) {
  validateSpendingLimit(draft);
  return withDatabase(name, db => keepFinishedDays(db, async () => {
    const current = await db.getFirstAsync<SpendingLimit>('SELECT * FROM spending_limits WHERE id=?', expected?.id ?? draft.id);
    assertExpectedLimit(current, expected);
    if (expected && expected.id !== draft.id) {
      const exists = await db.getFirstAsync('SELECT id FROM spending_limits WHERE id=?', draft.id);
      if (exists) throw new Error('This limit already exists.');
    }
    if (draft.cadence === 'Custom') {
      const overlap = await db.getFirstAsync(
        "SELECT id FROM spending_limits WHERE cadence='Custom' AND id<>? AND startDate<=? AND endDate>=? UNION ALL SELECT id FROM budget_periods WHERE startDate<=? AND endDate>=?",
        draft.id, draft.endDate, draft.startDate, draft.endDate, draft.startDate,
      );
      if (overlap) throw new Error('Another custom limit covers these dates. Choose different dates.');
    } else if (!expected || expected.id !== draft.id) {
      draft = await withEffectiveStart(db, draft);
      if (approvedId !== undefined) {
        const replaced = await sameStart(db, draft, expected);
        if (replaced && replaced.id !== approvedId) throw new Error('Your saved limits changed. Save again to review them.');
      }
      await replaceOverlaps(db, draft);
    }
    await db.runAsync(
      'INSERT INTO spending_limits(id,cadence,startDate,endDate,limitCentavos,allocations) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cadence=excluded.cadence,startDate=excluded.startDate,endDate=excluded.endDate,limitCentavos=excluded.limitCentavos,allocations=excluded.allocations',
      draft.id, draft.cadence, draft.startDate, draft.endDate, draft.limitCentavos, draft.allocations,
    );
  }, today), true);
}

// A limit that continues the active timeline counts from the start of its current window.
async function withEffectiveStart(db: SQLiteDatabase, draft: SpendingLimit): Promise<SpendingLimit> {
  const startDate = await earliestStart(db, draft.startDate);
  const active = await db.getFirstAsync<SpendingLimit>(
    "SELECT * FROM spending_limits WHERE cadence<>'Custom' AND startDate<=? AND (endDate IS NULL OR endDate>=?) ORDER BY startDate DESC LIMIT 1",
    startDate, startDate,
  );
  if (!active || active.id === draft.id) return { ...draft, startDate };
  const effective = draft.cadence === active.cadence
    ? limitWindow(active.cadence as Exclude<LimitCadence, 'Custom'>, startDate).startDate : startDate;
  return { ...draft, startDate: effective < active.startDate ? active.startDate : effective };
}

// replaceOverlaps deletes this one. Editing a limit replaces its own old row, which needs no question.
async function sameStart(db: SQLiteDatabase, draft: SpendingLimit, expected?: SpendingLimit) {
  return await db.getFirstAsync<SpendingLimit>(
    "SELECT * FROM spending_limits WHERE cadence<>'Custom' AND id<>? AND id<>? AND startDate=? AND (endDate IS NULL OR endDate>=?)",
    draft.id, expected?.id ?? draft.id, draft.startDate, draft.startDate,
  ) ?? undefined;
}

// The phone's date can move back (a flight west, a corrected clock), so a saved recurring limit
// may start after "today". A new limit then starts with the newest one, or right after it ended,
// so no saved timeline is lost or overlapped.
async function earliestStart(db: SQLiteDatabase, startDate: string) {
  const newest = await db.getFirstAsync<SpendingLimit>(
    "SELECT * FROM spending_limits WHERE cadence<>'Custom' AND startDate>? ORDER BY startDate DESC LIMIT 1", startDate,
  );
  if (!newest) return startDate;
  return newest.endDate ? shiftLimitDate(newest.endDate, 1) : newest.startDate;
}

// Recurring limits never overlap: backups refuse them. End each older one the day before, and
// replace one that starts on the same day.
async function replaceOverlaps(db: SQLiteDatabase, draft: SpendingLimit) {
  const overlaps = await db.getAllAsync<SpendingLimit>(
    "SELECT * FROM spending_limits WHERE cadence<>'Custom' AND id<>? AND startDate<=? AND (endDate IS NULL OR endDate>=?)",
    draft.id, draft.startDate, draft.startDate,
  );
  for (const rule of overlaps) {
    if (rule.startDate === draft.startDate) await db.runAsync('DELETE FROM spending_limits WHERE id=?', rule.id);
    else await db.runAsync('UPDATE spending_limits SET endDate=? WHERE id=?', shiftLimitDate(draft.startDate, -1), rule.id);
  }
}

function assertExpectedLimit(current: SpendingLimit | null, expected?: SpendingLimit) {
  if (Boolean(current) !== Boolean(expected) || (current && expected &&
    (current.id !== expected.id || current.cadence !== expected.cadence ||
     current.startDate !== expected.startDate || current.endDate !== expected.endDate ||
     current.limitCentavos !== expected.limitCentavos || current.allocations !== expected.allocations))) {
    throw new Error('This limit changed. Reopen it to continue.');
  }
}

export function deleteSpendingLimit(expected: SpendingLimit, today: string, name = 'bulsa.db') {
  return withDatabase(name, db => keepFinishedDays(db, async () => {
    const rule = await db.getFirstAsync<SpendingLimit>('SELECT * FROM spending_limits WHERE id=?', expected.id);
    assertExpectedLimit(rule, expected);
    if (expected.cadence === 'Custom' || expected.startDate >= today || (expected.endDate && expected.endDate < today)) {
      await db.runAsync('DELETE FROM spending_limits WHERE id=?', expected.id);
    } else {
      await db.runAsync('UPDATE spending_limits SET endDate=? WHERE id=?', shiftLimitDate(today, -1), expected.id);
    }
  }, today), true);
}
