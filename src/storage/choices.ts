import { withDatabase } from './database';
import type { SQLiteDatabase } from 'expo-sqlite';
import { previousNames, validateChoice, type ChoiceKind, type CustomChoice } from '../lib/choices';
import { limitAllocations, type SpendingLimit } from '../lib/spending-limits';
import { localDate } from '../lib/validation';
import { isCategoryIcon } from '../lib/category-icons';

function iconValue(icon: unknown): string | null {
  if (icon === undefined || icon === null) return null;
  if (!isCategoryIcon(icon)) throw new Error('Use one emoji as the icon.');
  return icon;
}

// Custom choices share the financial queue and backup transaction after schema5.
export function getChoices(kind: ChoiceKind, name = 'bulsa.db'): Promise<CustomChoice[]> {
  return withDatabase(name, db => db.getAllAsync<CustomChoice>('SELECT id,kind,name,icon,previousNames FROM custom_choices WHERE kind=? ORDER BY nameKey,id', kind));
}

function choiceError(error: unknown): never {
  if (error instanceof Error && /UNIQUE constraint/i.test(error.message)) throw new Error('That choice already exists.');
  throw error;
}

export async function addChoice(choice: CustomChoice, name = 'bulsa.db'): Promise<void> {
  choice = { ...choice, name: typeof choice.name === 'string' ? choice.name.trim() : choice.name };
  const key = validateChoice(choice.kind, choice.name);
  if (typeof choice.id !== 'string' || !choice.id.trim()) throw new Error('A choice ID is required.');
  const icon = iconValue(choice.icon);
  try { await withDatabase(name, async db => {
    await db.runAsync('INSERT INTO custom_choices(id,kind,name,nameKey,icon) VALUES(?,?,?,?,?)', choice.id, choice.kind, choice.name, key, icon);
    await releaseName(db, choice.id, choice.kind, choice.name);
  }, true); }
  catch (error) { choiceError(error); }
}

// A name in use again belongs to the choice that has it now, not to one renamed away from it.
async function releaseName(db: SQLiteDatabase, id: string, kind: ChoiceKind, name: string) {
  const others = await db.getAllAsync<CustomChoice>('SELECT id,kind,name,previousNames FROM custom_choices WHERE kind=? AND id<>? AND previousNames IS NOT NULL', kind, id);
  for (const other of others) {
    const names = previousNames(other);
    if (names.includes(name)) await savePreviousNames(db, other.id, names.filter(item => item !== name));
  }
}

function savePreviousNames(db: SQLiteDatabase, id: string, names: string[]) {
  return db.runAsync('UPDATE custom_choices SET previousNames=? WHERE id=?', names.length ? JSON.stringify(names) : null, id);
}

// Category limits for this month and later, and spending limits that have not ended, follow the
// rename. Finished periods keep the old name. If the new name already has a limit there, the two
// are added together, so the total never changes.
async function renameLimits(db: SQLiteDatabase, from: string, to: string, today: string) {
  const months = await db.getAllAsync<{ month: string; limitCentavos: number }>('SELECT month,limitCentavos FROM category_allocations WHERE category=? AND month>=?', from, today.slice(0, 7));
  for (const { month, limitCentavos } of months) {
    const existing = await db.getFirstAsync<{ limitCentavos: number }>('SELECT limitCentavos FROM category_allocations WHERE month=? AND category=?', month, to);
    if (existing) {
      await db.runAsync('UPDATE category_allocations SET limitCentavos=? WHERE month=? AND category=?', existing.limitCentavos + limitCentavos, month, to);
      await db.runAsync('DELETE FROM category_allocations WHERE month=? AND category=?', month, from);
    } else await db.runAsync('UPDATE category_allocations SET category=? WHERE month=? AND category=?', to, month, from);
  }
  for (const limit of await db.getAllAsync<SpendingLimit>('SELECT * FROM spending_limits WHERE endDate IS NULL OR endDate>=?', today)) {
    const rows = limitAllocations(limit);
    const renamed = rows.find(row => row.category === from);
    if (!renamed) continue;
    const next = rows.some(row => row.category === to)
      ? rows.filter(row => row !== renamed).map(row => row.category === to ? { ...row, limitCentavos: row.limitCentavos + renamed.limitCentavos } : row)
      : rows.map(row => row === renamed ? { ...row, category: to } : row);
    await db.runAsync('UPDATE spending_limits SET allocations=? WHERE id=?', JSON.stringify(next), limit.id);
  }
}

export async function renameChoice(id: string, kind: ChoiceKind, name: string, databaseName = 'bulsa.db', today = localDate()): Promise<void> {
  const key = validateChoice(kind, name);
  name = name.trim();
  try { await withDatabase(databaseName, async db => {
    const current = await db.getFirstAsync<CustomChoice>('SELECT id,kind,name,previousNames FROM custom_choices WHERE id=? AND kind=?', id, kind);
    if (!current) throw new Error('This choice no longer exists.');
    if (current.name === name) return;
    await db.runAsync('UPDATE custom_choices SET name=?,nameKey=? WHERE id=?', name, key, id);
    await savePreviousNames(db, id, [...previousNames(current).filter(item => item !== name && item !== current.name), current.name]);
    await releaseName(db, id, kind, name);
    if (kind === 'expense') {
      await renameLimits(db, current.name, name, today);
      // Quick add chips and bills follow too. After a removal they keep the name, and getQuickAdds asks for a new category.
      await db.runAsync('UPDATE quick_adds SET category=? WHERE category=?', name, current.name);
      await db.runAsync('UPDATE bills SET category=? WHERE category=?', name, current.name);
    }
  }, true); } catch (error) { choiceError(error); }
}

/** Sets or clears (null) a custom choice's icon. */
export async function setChoiceIcon(id: string, kind: ChoiceKind, icon: string | null, databaseName = 'bulsa.db'): Promise<void> {
  const value = iconValue(icon);
  await withDatabase(databaseName, async db => {
    const result = await db.runAsync('UPDATE custom_choices SET icon=? WHERE id=? AND kind=?', value, id, kind);
    if (!result.changes) throw new Error('This choice no longer exists.');
  }, true);
}

// Whether a category limit for this month or later, or a spending limit that has not ended, uses the name.
async function hasLimit(db: SQLiteDatabase, category: string, today: string) {
  if (await db.getFirstAsync('SELECT 1 AS found FROM category_allocations WHERE category=? AND month>=? LIMIT 1', category, today.slice(0, 7))) return true;
  const limits = await db.getAllAsync<SpendingLimit>('SELECT * FROM spending_limits WHERE endDate IS NULL OR endDate>=?', today);
  return limits.some(limit => limitAllocations(limit).some(row => row.category === category));
}

// Removing a renamed category also removes its earlier names, and spending saved under those would
// stop counting toward its limit. So its limit has to go first.
export async function removeChoice(id: string, kind: ChoiceKind, name = 'bulsa.db', today = localDate()): Promise<void> {
  await withDatabase(name, async db => {
    const current = await db.getFirstAsync<CustomChoice>('SELECT id,kind,name,previousNames FROM custom_choices WHERE id=? AND kind=?', id, kind);
    if (current && kind === 'expense' && previousNames(current).length && await hasLimit(db, current.name, today)) {
      throw new Error(`${current.name} still has a limit, and spending under its old name counts toward it. Remove its limit first.`);
    }
    await db.runAsync('DELETE FROM custom_choices WHERE id=? AND kind=?', id, kind);
  }, true);
}
