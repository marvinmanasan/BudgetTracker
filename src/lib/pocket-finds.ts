import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { choiceKey } from './choices';
import { shortPesos } from './quick-adds';
import { limitWindow } from './spending-limits';

/** `hiddenText` is the same fact without amounts, for when money is hidden. */
export type PocketFind = { text: string; hiddenText: string };

const USUAL_NEEDS = 5;
const RIDES = new Set(['jeep', 'jeepney', 'dyip', 'trike', 'tricycle', 'pedicab', 'bus', 'uv', 'van', 'taxi', 'grab', 'angkas', 'joyride', 'habal-habal', 'mrt', 'lrt', 'train', 'ferry', 'commute', 'pamasahe']);
// These words show that the chip pays for something other than the ride itself.
const NOT_RIDES = /\b(load|food|card|delivery|pabili)\b/;
// Everyday words read better in small letters. Any other name may be a brand and stays as typed.
const EVERYDAY = new Set(['kape', 'coffee', 'tea', 'milk tea', 'milktea', 'breakfast', 'almusal', 'lunch', 'tanghalian', 'baon', 'merienda', 'snack', 'dinner', 'hapunan', 'ulam', 'rice', 'water', 'tubig', 'load', 'parking', 'toll']);

/** One of what the chip buys: "ride" for a jeep, "kape" for a kape. */
export function chipWord(name: string): string {
  const key = choiceKey(name);
  if (!NOT_RIDES.test(key) && key.split(/\s+/).some(word => RIDES.has(word))) return 'ride';
  return EVERYDAY.has(key) ? key : name.trim();
}

export function ordinal(count: number): string {
  const teen = count % 100 >= 11 && count % 100 <= 13;
  return count + (teen ? 'th' : ['th', 'st', 'nd', 'rd'][count % 10] ?? 'th');
}

/**
 * One true fact after a quick add, or null when there is nothing useful to say. Records belong to
 * the same chip when their note is the chip's name. `data` may or may not hold the new record yet.
 */
export function pocketFind(data: Ledger, record: Transaction): PocketFind | null {
  const name = record.note?.trim();
  if (!name) return null;
  const key = choiceKey(name), week = limitWindow('Weekly', record.date).startDate;
  const earlier: number[] = [];
  let count = 1, total = record.amountCentavos;
  for (const row of data.transactions) {
    if (row.type !== 'expense' || !row.note || row.date > record.date || row.id === record.id) continue;
    // Quick adds save the name exactly, so the slower comparison is only for notes typed by hand.
    if (row.note !== name && choiceKey(row.note) !== key) continue;
    earlier.push(row.amountCentavos);
    if (row.date >= week) { count++; total += row.amountCentavos; }
  }
  const word = chipWord(name);
  if (count > 1) {
    const text = `${ordinal(count)} ${word} this week`;
    return Number.isSafeInteger(total) ? { text: `${text}, ${shortPesos(total)} so far`, hiddenText: text } : null;
  }
  if (earlier.length < USUAL_NEEDS) return null;
  // The middle amount: one expensive day does not change what is usual.
  const usual = earlier.sort((a, b) => a - b)[(earlier.length - 1) >> 1];
  const difference = record.amountCentavos - usual;
  if (!difference) return null;
  const rest = `${difference > 0 ? 'more' : 'less'} than your usual ${word}`;
  return { text: `${shortPesos(Math.abs(difference))} ${rest}`, hiddenText: rest[0].toUpperCase() + rest.slice(1) };
}
