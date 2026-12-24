import { withDatabase } from './database';
import { checkLedger, readLedger } from './wallets';
import { staleTotalBudgetReview, totalBudgetPreview, type AdjustmentSplit } from '../lib/total-budget';
import { validateDate } from '../lib/validation';

type TotalBudgetInput = { id: string; targetCentavos: number; reason: string; date: string }
  & ({ walletId: string } | { splits: readonly AdjustmentSplit[] });

export async function setTotalBudget(input: TotalBudgetInput, signature: string, name = 'bulsa.db'): Promise<void> {
  input = { ...input };
  const selection = 'walletId' in input ? input.walletId : input.splits.map(split => ({ ...split }));
  if (!input.id.trim() || !input.reason.trim()) throw new Error('Enter a reason for this correction.');
  validateDate(input.date);
  await withDatabase(name, async db => {
    const data = await readLedger(db);
    if (JSON.stringify(data) !== signature) throw new Error(staleTotalBudgetReview);
    const preview = totalBudgetPreview(data, selection, input.targetCentavos);
    if (!preview.deltaCentavos) return;
    const reason = input.reason.trim();
    const changes = [...data.changes];
    for (const [index, adjustment] of preview.adjustments.entries()) {
      const id = preview.adjustments.length === 1 ? input.id : `${input.id}:${index + 1}`;
      await db.runAsync(
        "INSERT INTO balance_changes(id,walletId,kind,deltaCentavos,date,reason,targetCentavos) VALUES(?,?,'adjustment',?,?,?,?)",
        id, adjustment.walletId, adjustment.deltaCentavos, input.date, reason, adjustment.targetCentavos,
      );
      changes.push({ id, ...adjustment, kind: 'adjustment', date: input.date, reason });
    }
    checkLedger({ ...data, changes });
  }, true);
}
