import type { SQLiteDatabase } from 'expo-sqlite';
import { IPON_WEEKS, iponTarget, iponWeekCentavos, iponWeekOf } from '../lib/daily-records';
import { shortPesos } from '../lib/money';
import { localDate, validateCentavos, validateDate } from '../lib/validation';
import type { IponPlan, SavingsGoalKind } from '../types/daily';
import { withDatabase } from './database';

// kind, brokenOn and week are left out for an ordinary goal, an unbroken one and a record without a week.
// Only an ipon has a plan. One from before plans existed has no day it started on, and none of the date rules.
export type SavingsGoal = { id: string; title: string; targetCentavos: number; deadline?: string | null; kind?: SavingsGoalKind; brokenOn?: string | null; plan?: IponPlan | null; startedOn?: string | null };
export type SavingsContribution = { id: string; goalId: string; amountCentavos: number; date: string; note: string; week?: number | null };
export type Savings = { goals: SavingsGoal[]; contributions: SavingsContribution[] };

async function readSavings(db: SQLiteDatabase): Promise<Savings> {
  const rows = await db.getAllAsync<SavingsGoal>('SELECT id,title,targetCentavos,deadline,kind,brokenOn,plan,startedOn FROM savings_goals ORDER BY id');
  const goals = rows.map(({ deadline, kind, brokenOn, plan, startedOn, ...goal }) => ({
    ...goal, ...(deadline === null ? {} : { deadline }), ...(kind === 'ipon' ? { kind } : {}), ...(brokenOn === null ? {} : { brokenOn }), ...(plan === null ? {} : { plan }), ...(startedOn === null ? {} : { startedOn }),
  }));
  const records = await db.getAllAsync<SavingsContribution>('SELECT id,goalId,amountCentavos,date,note,week FROM savings_contributions ORDER BY date DESC,id DESC');
  const contributions = records.map(({ week, ...record }) => week === null ? record : { ...record, week });
  // Read integers individually; SQL SUM can overflow before JavaScript validates it.
  let total = 0;
  for (const contribution of contributions) {
    validateCentavos(contribution.amountCentavos, true);
    total += contribution.amountCentavos;
    if (!Number.isSafeInteger(total)) throw new Error('Savings total exceeds safe integer centavos.');
  }
  return { goals, contributions };
}

export function getSavings(name = 'bulsa.db'): Promise<Savings> {
  return withDatabase(name, readSavings);
}

// Each write below comes in two forms: ...WithState resolves to the savings as saved, so the screen
// can show them at once, and the plain one resolves to nothing.
export async function saveSavingsGoalWithState(goal: SavingsGoal, name = 'bulsa.db'): Promise<Savings> {
  goal = { ...goal };
  if (![goal.id, goal.title].every(value => typeof value === 'string' && value.trim())) throw new Error('A goal ID and title are required.');
  validateCentavos(goal.targetCentavos, true);
  if (goal.deadline != null) validateDate(goal.deadline);
  return withDatabase(name, async db => {
    const current = await db.getFirstAsync<SavingsGoal>('SELECT targetCentavos,deadline,kind,brokenOn FROM savings_goals WHERE id=?', goal.id);
    if ((current?.kind ?? 'goal') !== (goal.kind ?? current?.kind ?? 'goal')) throw new Error('The 52-week ipon and a savings goal cannot be swapped.');
    if (current && current.targetCentavos !== goal.targetCentavos) {
      if (current.kind === 'ipon') throw new Error('The target of a 52-week ipon that has started cannot change.');
      if (current.brokenOn !== null) throw new Error(brokenGoal);
    }
    const deadline = goal.deadline === undefined ? current?.deadline ?? null : goal.deadline;
    await db.runAsync('INSERT INTO savings_goals(id,title,targetCentavos,deadline) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,targetCentavos=excluded.targetCentavos,deadline=excluded.deadline', goal.id, goal.title, goal.targetCentavos, deadline);
    return readSavings(db);
  }, true);
}

export async function saveSavingsGoal(...args: Parameters<typeof saveSavingsGoalWithState>): Promise<void> {
  await saveSavingsGoalWithState(...args);
}

const brokenGoal = 'This alkansya is broken open. Open it again before changing its records.';

async function requireOpenGoal(db: SQLiteDatabase, id: string): Promise<{ kind: SavingsGoalKind; plan: IponPlan | null; targetCentavos: number; startedOn: string | null }> {
  const goal = await db.getFirstAsync<{ kind: SavingsGoalKind; brokenOn: string | null; plan: IponPlan | null; targetCentavos: number; startedOn: string | null }>('SELECT kind,brokenOn,plan,targetCentavos,startedOn FROM savings_goals WHERE id=?', id);
  if (!goal) throw new Error('Savings goal not found.');
  if (goal.brokenOn !== null) throw new Error(brokenGoal);
  return goal;
}

// An ipon cannot be filled in afterwards or ahead: a save counts on the day it is made. There is no server
// to ask for the time, so a phone date that was set back is told by the records that are already later.
async function requireRealDay(db: SQLiteDatabase, goalId: string, startedOn: string, date: string) {
  const later = await db.getFirstAsync('SELECT id FROM savings_contributions WHERE goalId=? AND date>?', goalId, date);
  if (later) throw new Error('This ipon has a save with a later date. Check your phone’s date, or delete that save.');
  const saved = await db.getFirstAsync<{ newest: string | null }>('SELECT MAX(createdAt) AS newest FROM transactions');
  if (date < startedOn) throw new Error('This ipon starts on a later date. Check your phone’s date.');
  if (saved?.newest && Date.parse(saved.newest) > Date.now() + CLOCK_SLACK_MS) throw new Error(`Bulsa has an expense or income saved later than now, on ${saved.newest.slice(0, 10)}. Check your phone’s date, or delete that record.`);
}
/** A phone corrects its clock by a little from time to time. */
const CLOCK_SLACK_MS = 5 * 60 * 1000;

function validateContribution(record: SavingsContribution) {
  if (![record.id, record.goalId].every(value => typeof value === 'string' && value.trim())) throw new Error('A contribution ID and goal are required.');
  if (typeof record.note !== 'string') throw new Error('Note must be text.');
  validateCentavos(record.amountCentavos, true);
  validateDate(record.date);
}

/** Saves a coin or a typed amount. A week of an ipon with a fixed amount is paid with punchIponWeek instead. */
export async function recordSavingsContributionWithState(record: SavingsContribution, name = 'bulsa.db', today = localDate()): Promise<Savings> {
  record = { ...record };
  validateContribution(record);
  if (record.week != null) throw new Error('Punch the ipon card to pay a week.');
  return withDatabase(name, async db => {
    const { plan, startedOn } = await requireOpenGoal(db, record.goalId);
    if (plan === 'any' && startedOn) {
      if (record.date !== today) throw new Error('A save for the ipon counts on the day you make it.');
      if (iponWeekOf(startedOn, today) > IPON_WEEKS) throw new Error('The 52 weeks are over. Break this ipon open.');
      await requireRealDay(db, record.goalId, startedOn, today);
    }
    await db.runAsync('INSERT INTO savings_contributions(id,goalId,amountCentavos,date,note) VALUES(?,?,?,?,?)', record.id, record.goalId, record.amountCentavos, record.date, record.note);
    return readSavings(db);
  }, true);
}

export async function recordSavingsContribution(...args: Parameters<typeof recordSavingsContributionWithState>): Promise<void> {
  await recordSavingsContributionWithState(...args);
}

async function requireUnchangedContribution(db: SQLiteDatabase, expected: SavingsContribution) {
  const current = await db.getFirstAsync<SavingsContribution>('SELECT id,goalId,amountCentavos,date,note,week FROM savings_contributions WHERE id=?', expected.id);
  if (!current || !sameContribution(current, expected)) {
    throw new Error('This savings record changed or was deleted. Close this correction and open the current record again.');
  }
  return requireOpenGoal(db, current.goalId);
}

function sameContribution(a: SavingsContribution, b: SavingsContribution) {
  return a.goalId === b.goalId && a.amountCentavos === b.amountCentavos && a.date === b.date && a.note === b.note && (a.week ?? null) === (b.week ?? null);
}

/** Corrects the amount, date or note. A punched week stays punched, so it keeps at least its amount. */
export async function updateSavingsContributionWithState(record: SavingsContribution, expected: SavingsContribution, name = 'bulsa.db'): Promise<Savings> {
  record = { ...record }; expected = { ...expected };
  validateContribution(record); validateContribution(expected);
  if (record.id !== expected.id || record.goalId !== expected.goalId) throw new Error('A correction must keep the same savings record and goal.');
  return withDatabase(name, async db => {
    const goal = await requireUnchangedContribution(db, expected);
    if (goal.startedOn) {
      if (record.date !== expected.date) throw new Error('The date of an ipon save cannot change.');
      if (expected.week && record.amountCentavos < iponWeekCentavos(goal, expected.week)) throw new Error(`Week ${expected.week} needs ${shortPesos(iponWeekCentavos(goal, expected.week))}. If you did not save it, delete the record and the week opens again.`);
    }
    await db.runAsync('UPDATE savings_contributions SET amountCentavos=?,date=?,note=? WHERE id=?', record.amountCentavos, record.date, record.note, record.id);
    return readSavings(db);
  }, true);
}

export async function updateSavingsContribution(...args: Parameters<typeof updateSavingsContributionWithState>): Promise<void> {
  await updateSavingsContributionWithState(...args);
}

export async function deleteSavingsContributionWithState(expected: SavingsContribution, name = 'bulsa.db'): Promise<Savings> {
  expected = { ...expected };
  validateContribution(expected);
  return withDatabase(name, async db => {
    await requireUnchangedContribution(db, expected);
    await db.runAsync('DELETE FROM savings_contributions WHERE id=?', expected.id);
    return readSavings(db);
  }, true);
}

export async function deleteSavingsContribution(...args: Parameters<typeof deleteSavingsContributionWithState>): Promise<void> {
  await deleteSavingsContributionWithState(...args);
}

/** Undo of a coin or punch that was just saved. An undone ipon week is open again. */
export function undoSavingsContribution(id: string, name = 'bulsa.db'): Promise<Savings> {
  return withDatabase(name, async db => {
    const record = await db.getFirstAsync<{ goalId: string }>('SELECT goalId FROM savings_contributions WHERE id=?', id);
    if (!record) throw new Error('This savings record was already removed.');
    await requireOpenGoal(db, record.goalId);
    await db.runAsync('DELETE FROM savings_contributions WHERE id=?', id);
    return readSavings(db);
  }, true);
}

export async function deleteSavingsGoalWithState(expected: SavingsGoal, contributions: SavingsContribution[], name = 'bulsa.db'): Promise<Savings> {
  expected = { ...expected };
  contributions = contributions.map(record => ({ ...record }));
  if (typeof expected.id !== 'string' || !expected.id.trim()) throw new Error('A savings goal is required.');
  return withDatabase(name, async db => {
    const current = await db.getFirstAsync<SavingsGoal>('SELECT id,title,targetCentavos,deadline,kind,brokenOn,plan,startedOn FROM savings_goals WHERE id=?', expected.id);
    const changed = () => new Error('This savings goal or its records changed or were deleted. Close this confirmation and reload Savings before trying again.');
    if (!current || current.title !== expected.title || current.targetCentavos !== expected.targetCentavos || (current.deadline ?? null) !== (expected.deadline ?? null)
      || current.kind !== (expected.kind ?? 'goal') || (current.brokenOn ?? null) !== (expected.brokenOn ?? null)
      || (current.plan ?? null) !== (expected.plan ?? null) || (current.startedOn ?? null) !== (expected.startedOn ?? null)) throw changed();
    const records = await db.getAllAsync<SavingsContribution>('SELECT id,goalId,amountCentavos,date,note,week FROM savings_contributions WHERE goalId=?', expected.id);
    const approved = new Map(contributions.map(record => [record.id, record]));
    if (records.length !== contributions.length || approved.size !== contributions.length || records.some(record => {
      const original = approved.get(record.id);
      return !original || !sameContribution(original, record);
    })) throw changed();
    // Children must be removed first; both deletions share the same transaction.
    await db.runAsync('DELETE FROM savings_contributions WHERE goalId=?', expected.id);
    await db.runAsync('DELETE FROM savings_goals WHERE id=?', expected.id);
    return readSavings(db);
  }, true);
}

export async function deleteSavingsGoal(...args: Parameters<typeof deleteSavingsGoalWithState>): Promise<void> {
  await deleteSavingsGoalWithState(...args);
}

async function requireNoRunningIpon(db: SQLiteDatabase) {
  if (await db.getFirstAsync("SELECT id FROM savings_goals WHERE kind='ipon' AND brokenOn IS NULL")) throw new Error('One 52-week ipon runs at a time. Finish or delete the current one first.');
}

/** Starts the 52-week ipon as its own savings goal. */
export async function startIpon(input: { id: string; plan: IponPlan; stepCentavos?: number; title?: string; date?: string }, name = 'bulsa.db'): Promise<Savings> {
  const { id, plan, stepCentavos = 0, title = '52-week ipon', date = localDate() } = input;
  if (![id, title].every(value => typeof value === 'string' && value.trim())) throw new Error('A goal ID and title are required.');
  if (plan !== 'any') validateCentavos(stepCentavos, true);
  const target = iponTarget(plan, stepCentavos);
  if (!Number.isSafeInteger(target)) throw new Error('This amount is too large for 52 weeks.');
  validateDate(date);
  return withDatabase(name, async db => {
    await requireNoRunningIpon(db);
    await db.runAsync("INSERT INTO savings_goals(id,title,targetCentavos,deadline,kind,plan,startedOn) VALUES(?,?,?,NULL,'ipon',?,?)", id, title, target, plan, date);
    return readSavings(db);
  }, true);
}

/** Pays the week shown on the card. A second tap, or a card that is out of date, is refused and saves nothing. */
export async function punchIponWeek(input: { id: string; goalId: string; week: number; date?: string }, name = 'bulsa.db'): Promise<Savings> {
  const { id, goalId, week, date = localDate() } = input;
  if (![id, goalId].every(value => typeof value === 'string' && value.trim())) throw new Error('A contribution ID and goal are required.');
  if (!Number.isInteger(week) || week < 1 || week > IPON_WEEKS) throw new Error('Choose a week from 1 to 52.');
  validateDate(date);
  return withDatabase(name, async db => {
    const goal = await requireOpenGoal(db, goalId);
    if (goal.kind !== 'ipon' || goal.plan === 'any') throw new Error('Only the 52-week ipon with a set amount has weeks to punch.');
    if (goal.startedOn) {
      if (week > iponWeekOf(goal.startedOn, date)) throw new Error(`Week ${week} is not open yet.`);
      await requireRealDay(db, goalId, goal.startedOn, date);
    }
    const paid = new Set((await db.getAllAsync<{ week: number }>('SELECT week FROM savings_contributions WHERE goalId=? AND week IS NOT NULL', goalId)).map(row => row.week));
    if (paid.has(week)) throw new Error(`Week ${week} is already punched.`);
    // Weeks are paid in order, so the next one is the first without a record.
    let next = 1;
    while (paid.has(next)) next++;
    if (week !== next) throw new Error(`Punch week ${next} first.`);
    await db.runAsync("INSERT INTO savings_contributions(id,goalId,amountCentavos,date,note,week) VALUES(?,?,?,?,?,?)", id, goalId, iponWeekCentavos(goal, week), date, `Week ${week}`, week);
    return readSavings(db);
  }, true);
}

/** Breaks a finished goal open. Finished means the target is reached, every ipon week is punched, or the 52 weeks of an ipon without a target are over. A second tap changes nothing. */
export async function breakOpenGoal(id: string, date = localDate(), name = 'bulsa.db'): Promise<Savings> {
  validateDate(date);
  return withDatabase(name, async db => {
    const data = await readSavings(db);
    const goal = data.goals.find(row => row.id === id);
    if (!goal) throw new Error('Savings goal not found.');
    if (goal.brokenOn) return data;
    const records = data.contributions.filter(row => row.goalId === id);
    const reached = goal.plan === 'any' ? iponWeekOf(goal.startedOn!, date) > IPON_WEEKS
      : goal.kind === 'ipon' ? records.filter(row => row.week).length === IPON_WEEKS
        : records.reduce((sum, row) => sum + row.amountCentavos, 0) >= goal.targetCentavos;
    if (!reached) throw new Error('This goal is not reached yet.');
    await db.runAsync('UPDATE savings_goals SET brokenOn=? WHERE id=?', date, id);
    return readSavings(db);
  }, true);
}

/** Opens a broken goal again, so its records can change. */
export async function openGoalAgain(id: string, name = 'bulsa.db'): Promise<Savings> {
  return withDatabase(name, async db => {
    const goal = await db.getFirstAsync<{ kind: SavingsGoalKind; brokenOn: string | null }>('SELECT kind,brokenOn FROM savings_goals WHERE id=?', id);
    if (!goal) throw new Error('Savings goal not found.');
    if (goal.brokenOn !== null) {
      if (goal.kind === 'ipon') await requireNoRunningIpon(db);
      await db.runAsync('UPDATE savings_goals SET brokenOn=NULL WHERE id=?', id);
    }
    return readSavings(db);
  }, true);
}
