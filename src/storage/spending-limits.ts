import { withDatabase } from './database';
import { limitWindow, shiftLimitDate, validateSpendingLimit, type SpendingLimit } from '../lib/spending-limits';

export function getSpendingLimits(name = 'bulsa.db') {
  return withDatabase(name, db => db.getAllAsync<SpendingLimit>('SELECT * FROM spending_limits ORDER BY startDate DESC, id'));
}

export async function saveSpendingLimit(draft: SpendingLimit, expected?: SpendingLimit, name = 'bulsa.db') {
  validateSpendingLimit(draft);
  return withDatabase(name, async db => {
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
      const active = await db.getFirstAsync<SpendingLimit>(
        "SELECT * FROM spending_limits WHERE cadence<>'Custom' AND startDate<=? AND (endDate IS NULL OR endDate>=?) ORDER BY startDate DESC LIMIT 1",
        draft.startDate, draft.startDate,
      );
      if (active && active.id !== draft.id) {
        const effective = draft.cadence === active.cadence
          ? limitWindow(draft.cadence, draft.startDate).startDate : draft.startDate;
        draft = { ...draft, startDate: effective < active.startDate ? active.startDate : effective };
        if (active.startDate === draft.startDate) await db.runAsync('DELETE FROM spending_limits WHERE id=?', active.id);
        else await db.runAsync('UPDATE spending_limits SET endDate=? WHERE id=?', shiftLimitDate(draft.startDate, -1), active.id);
      }
    }
    await db.runAsync(
      'INSERT INTO spending_limits(id,cadence,startDate,endDate,limitCentavos,allocations) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cadence=excluded.cadence,startDate=excluded.startDate,endDate=excluded.endDate,limitCentavos=excluded.limitCentavos,allocations=excluded.allocations',
      draft.id, draft.cadence, draft.startDate, draft.endDate, draft.limitCentavos, draft.allocations,
    );
  }, true);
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
  return withDatabase(name, async db => {
    const rule = await db.getFirstAsync<SpendingLimit>('SELECT * FROM spending_limits WHERE id=?', expected.id);
    assertExpectedLimit(rule, expected);
    if (expected.cadence === 'Custom' || expected.startDate >= today || (expected.endDate && expected.endDate < today)) {
      await db.runAsync('DELETE FROM spending_limits WHERE id=?', expected.id);
    } else {
      await db.runAsync('UPDATE spending_limits SET endDate=? WHERE id=?', shiftLimitDate(today, -1), expected.id);
    }
  }, true);
}
