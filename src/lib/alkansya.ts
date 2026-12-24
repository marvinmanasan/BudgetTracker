import type { SavingsContribution, SavingsGoal } from '../storage/savings';
import type { SavingsGoalKind } from '../types/daily';
import { readableDateRange } from './display-date';
import { formatCentavos } from './money';
import { validateCentavos } from './validation';

export type AlkansyaGoal = SavingsGoal & { kind?: SavingsGoalKind; brokenOn?: string | null };
export type AlkansyaState = 'filling' | 'ready' | 'broken';

const COINS_CENTAVOS = [20, 50, 100, 500, 1000, 5000, 10000].map(pesos => pesos * 100);
const MARKS = ['a quarter', 'halfway', 'three quarters', 'full'];

/** "₱6,000", or "₱1,225.50" when there are centavos. */
export function shortPesos(centavos: number): string {
  return formatCentavos(centavos).replace(/\.00$/, '');
}

export function sumSavings(records: { amountCentavos: number }[]): number {
  let total = 0;
  for (const record of records) {
    validateCentavos(record.amountCentavos, true);
    total += record.amountCentavos;
    if (!Number.isSafeInteger(total)) throw new Error('Savings total is outside the safe range.');
  }
  return total;
}

/** What each goal holds, in one pass. */
export function savedByGoal(contributions: SavingsContribution[]): Map<string, number> {
  const groups = new Map<string, SavingsContribution[]>();
  for (const record of contributions) {
    const group = groups.get(record.goalId);
    if (group) group.push(record); else groups.set(record.goalId, [record]);
  }
  return new Map(Array.from(groups, ([id, records]) => [id, sumSavings(records)]));
}

/** Up to three coins, about 1%, 10% and 20% of the goal. Fewer when little is left, because no two are the same. */
export function alkansyaCoins(targetCentavos: number, savedCentavos: number): number[] {
  const left = targetCentavos - savedCentavos;
  if (left <= 0) return [];
  let previous = -1;
  const coins = [100, 10, 5].map((share, position) => {
    const wanted = targetCentavos / share;
    let nearest = 0;
    COINS_CENTAVOS.forEach((coin, index) => {
      if (Math.abs(coin - wanted) < Math.abs(COINS_CENTAVOS[nearest] - wanted)) nearest = index;
    });
    // Two shares can round to the same coin. Step up, and leave room above for the larger ones.
    previous = Math.min(COINS_CENTAVOS.length - 3 + position, Math.max(previous + 1, nearest));
    return COINS_CENTAVOS[previous];
  });
  return [...new Set(coins.map(coin => Math.min(coin, left)))];
}

function nextMark(targetCentavos: number, savedCentavos: number): string {
  for (const [index, name] of MARKS.entries()) {
    // Round the mark up, so "halfway" is never reached early.
    const mark = Number((BigInt(targetCentavos) * BigInt(index + 1) + 3n) / 4n);
    if (savedCentavos < mark) return `${shortPesos(mark - savedCentavos)} more to ${name}`;
  }
  return 'Ready to break open';
}

export function alkansya(goal: AlkansyaGoal, savedCentavos: number) {
  const { targetCentavos, brokenOn } = goal;
  if (!Number.isSafeInteger(targetCentavos) || targetCentavos <= 0) throw new Error('Enter a positive savings target.');
  if (savedCentavos !== 0) validateCentavos(savedCentavos, true);
  const state: AlkansyaState = brokenOn ? 'broken' : savedCentavos >= targetCentavos ? 'ready' : 'filling';
  return {
    state,
    level: Math.min(1, savedCentavos / targetCentavos),
    savedCentavos,
    remainingCentavos: Math.max(0, targetCentavos - savedCentavos),
    // A broken alkansya must be opened again before its records change.
    coins: state === 'filling' ? alkansyaCoins(targetCentavos, savedCentavos) : [],
    nextMarkText: brokenOn ? `Broken open on ${readableDateRange(brokenOn, brokenOn)}` : nextMark(targetCentavos, savedCentavos),
  };
}

/** The unfinished goal with the newest record, or the first unfinished one while there are no records. */
export function overviewGoal<G extends AlkansyaGoal>(goals: G[], contributions: SavingsContribution[]): G | null {
  const unfinished = new Map(goals.filter(goal => !goal.brokenOn).map(goal => [goal.id, goal]));
  let newest: SavingsContribution | undefined;
  for (const record of contributions) {
    if (!unfinished.has(record.goalId)) continue;
    // Same order as the saved list: date, then id.
    if (!newest || record.date > newest.date || (record.date === newest.date && record.id > newest.id)) newest = record;
  }
  const first = unfinished.values().next().value;
  return (newest ? unfinished.get(newest.goalId) : first) ?? null;
}

/** Broken goals, the newest first. */
export function finishedGoals<G extends AlkansyaGoal>(goals: G[], contributions: SavingsContribution[]) {
  const saved = savedByGoal(contributions);
  return goals.filter(goal => goal.brokenOn)
    .sort((a, b) => a.brokenOn! < b.brokenOn! ? 1 : a.brokenOn! > b.brokenOn! ? -1 : 0)
    .map(goal => ({ goal, savedCentavos: saved.get(goal.id) ?? 0 }));
}
