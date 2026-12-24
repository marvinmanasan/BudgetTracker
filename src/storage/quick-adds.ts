import type { SQLiteDatabase } from 'expo-sqlite';
import { PRESET_CHOICES, choiceKey } from '../lib/choices';
import { MAX_QUICK_ADDS, MAX_QUICK_ADD_NAME } from '../lib/daily-records';
import { validateCentavos } from '../lib/validation';
import type { QuickAdd } from '../types/daily';
import { withDatabase } from './database';

/** needsCategory: its category was removed, so the next tap asks for a new one before saving anything. */
export type QuickAddChip = QuickAdd & { needsCategory: boolean };
export type QuickAddInput = Pick<QuickAdd, 'id' | 'name' | 'category' | 'amountCentavos'>;

async function expenseCategories(db: SQLiteDatabase) {
  const custom = await db.getAllAsync<{ name: string }>("SELECT name FROM custom_choices WHERE kind='expense'");
  return new Set([...PRESET_CHOICES.expense, ...custom.map(row => row.name)]);
}

async function readQuickAdds(db: SQLiteDatabase): Promise<QuickAddChip[]> {
  const rows = await db.getAllAsync<Omit<QuickAdd, 'confirmed'> & { confirmed: number }>('SELECT id,name,category,amountCentavos,position,confirmed FROM quick_adds ORDER BY position');
  const categories = await expenseCategories(db);
  return rows.map(row => ({ ...row, confirmed: row.confirmed === 1, needsCategory: !categories.has(row.category) }));
}

export function getQuickAdds(name = 'bulsa.db'): Promise<QuickAddChip[]> {
  return withDatabase(name, readQuickAdds);
}

// The trimmed name and its key, once the chip may be saved.
async function checkChip(db: SQLiteDatabase, chip: QuickAddInput) {
  if (typeof chip.name !== 'string' || !chip.name.trim() || chip.name.trim().normalize('NFC').length > MAX_QUICK_ADD_NAME) throw new Error(`Enter a name with 1 to ${MAX_QUICK_ADD_NAME} characters.`);
  validateCentavos(chip.amountCentavos, true);
  if (!(await expenseCategories(db)).has(chip.category)) throw new Error('Choose a category for this quick add.');
  const name = chip.name.trim().normalize('NFC'), key = choiceKey(name);
  if (await db.getFirstAsync('SELECT id FROM quick_adds WHERE nameKey=? AND id<>?', key, chip.id)) throw new Error('Another quick add already uses this name.');
  return { name, key };
}

/** Adds a chip at the end. Its price was typed in, so it counts as confirmed. */
export function addQuickAdd(chip: QuickAddInput, name = 'bulsa.db'): Promise<QuickAddChip[]> {
  chip = { ...chip };
  return withDatabase(name, async db => {
    if (typeof chip.id !== 'string' || !chip.id.trim()) throw new Error('A quick add ID is required.');
    const saved = await readQuickAdds(db);
    if (saved.some(row => row.id === chip.id)) throw new Error('This quick add is already saved.');
    if (saved.length >= MAX_QUICK_ADDS) throw new Error(`You can keep up to ${MAX_QUICK_ADDS} quick adds. Remove one first.`);
    const label = await checkChip(db, chip);
    await db.runAsync('INSERT INTO quick_adds(id,name,nameKey,category,amountCentavos,position,confirmed) VALUES(?,?,?,?,?,?,1)', chip.id, label.name, label.key, chip.category, chip.amountCentavos, saved.length);
    return readQuickAdds(db);
  }, true);
}

/** Changes a chip. The price was on screen, so saving also confirms it. */
export function updateQuickAdd(chip: QuickAddInput, name = 'bulsa.db'): Promise<QuickAddChip[]> {
  chip = { ...chip };
  return withDatabase(name, async db => {
    const label = await checkChip(db, chip);
    const result = await db.runAsync('UPDATE quick_adds SET name=?,nameKey=?,category=?,amountCentavos=?,confirmed=1 WHERE id=?', label.name, label.key, chip.category, chip.amountCentavos, chip.id);
    if (!result.changes) throw new Error(missingChip);
    return readQuickAdds(db);
  }, true);
}

const missingChip = 'This quick add no longer exists.';

/** The real price of a starter chip, asked on its first tap. */
export function confirmQuickAddPrice(id: string, amountCentavos: number, name = 'bulsa.db'): Promise<QuickAddChip[]> {
  return withDatabase(name, async db => {
    validateCentavos(amountCentavos, true);
    const result = await db.runAsync('UPDATE quick_adds SET amountCentavos=?,confirmed=1 WHERE id=?', amountCentavos, id);
    if (!result.changes) throw new Error(missingChip);
    return readQuickAdds(db);
  }, true);
}

/** Puts the chips in this order. The list must name every saved chip once. */
export function reorderQuickAdds(ids: readonly string[], name = 'bulsa.db'): Promise<QuickAddChip[]> {
  ids = [...ids];
  return withDatabase(name, async db => {
    const saved = await readQuickAdds(db);
    if (ids.length !== saved.length || new Set(ids).size !== ids.length || saved.some(row => !ids.includes(row.id))) throw new Error('Your quick adds changed. Try again.');
    for (const [position, id] of ids.entries()) await db.runAsync('UPDATE quick_adds SET position=? WHERE id=?', position, id);
    return readQuickAdds(db);
  }, true);
}

/** Removes a chip and closes the gap. Expenses saved with it stay. A second tap changes nothing. */
export function removeQuickAdd(id: string, name = 'bulsa.db'): Promise<QuickAddChip[]> {
  return withDatabase(name, async db => {
    const chip = await db.getFirstAsync<{ position: number }>('SELECT position FROM quick_adds WHERE id=?', id);
    if (chip) {
      await db.runAsync('DELETE FROM quick_adds WHERE id=?', id);
      await db.runAsync('UPDATE quick_adds SET position=position-1 WHERE position>?', chip.position);
    }
    return readQuickAdds(db);
  }, true);
}
