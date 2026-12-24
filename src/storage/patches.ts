import type { SQLiteDatabase } from 'expo-sqlite';
import { localDate, validateDate } from '../lib/validation';
import { PATCH_IDS, type EarnedPatch, type PatchId } from '../types/daily';
import { withDatabase } from './database';

// Internal reader: call inside the storage queue.
export function readEarnedPatches(db: SQLiteDatabase): Promise<EarnedPatch[]> {
  return db.getAllAsync<EarnedPatch>('SELECT patchId,earnedOn,sewnOn FROM earned_patches ORDER BY earnedOn,rowid');
}

/** Earned patches, oldest first. */
export function getEarnedPatches(name = 'bulsa.db'): Promise<EarnedPatch[]> {
  return withDatabase(name, readEarnedPatches);
}

/** Keeps newly earned patches. One that is already earned keeps its date and stitches. */
export async function addEarnedPatches(ids: readonly PatchId[], earnedOn = localDate(), name = 'bulsa.db'): Promise<EarnedPatch[]> {
  ids = [...ids];
  if (ids.some(id => !PATCH_IDS.includes(id))) throw new Error('This patch does not exist.');
  validateDate(earnedOn);
  return withDatabase(name, async db => {
    for (const id of ids) await db.runAsync('INSERT INTO earned_patches(patchId,earnedOn) VALUES(?,?) ON CONFLICT(patchId) DO NOTHING', id, earnedOn);
    return readEarnedPatches(db);
  }, true);
}

/** Sews an earned patch. Sewing it again keeps the first date. */
export async function sewPatch(id: PatchId, sewnOn = localDate(), name = 'bulsa.db'): Promise<EarnedPatch[]> {
  validateDate(sewnOn);
  return withDatabase(name, async db => {
    if (!await db.getFirstAsync('SELECT patchId FROM earned_patches WHERE patchId=?', id)) throw new Error('Earn this patch before sewing it.');
    await db.runAsync('UPDATE earned_patches SET sewnOn=? WHERE patchId=? AND sewnOn IS NULL', sewnOn, id);
    return readEarnedPatches(db);
  }, true);
}
