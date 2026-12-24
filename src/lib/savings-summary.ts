import type { SavingsGoal, SavingsContribution } from '../storage/savings';
// Newest first, in the same order as the saved list (SQLite's date DESC, id DESC). localeCompare is slow on Android.
const descending = (a: string, b: string) => a < b ? 1 : a > b ? -1 : 0;
export function savingsSummary(goal: SavingsGoal, records: SavingsContribution[]) {
  if (!Number.isSafeInteger(goal.targetCentavos) || goal.targetCentavos <= 0) throw new Error('Enter a positive savings target.');
  const history = records.filter(r => r.goalId === goal.id).sort((a, b) => descending(a.date, b.date) || descending(a.id, b.id));
  let total = 0n;
  for (const record of history) {
    if (!Number.isSafeInteger(record.amountCentavos) || record.amountCentavos <= 0) throw new Error('Invalid savings contribution.');
    total += BigInt(record.amountCentavos);
  }
  const savedCentavos = Number(total);
  if (!Number.isSafeInteger(savedCentavos)) throw new Error('Savings total is outside the safe range.');
  return { savedCentavos, remainingCentavos: goal.targetCentavos - savedCentavos, progress: Math.min(1, savedCentavos / goal.targetCentavos), history };
}
