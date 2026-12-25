import type { LowAmount } from '../types/bill';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { sharedBalances } from './ledger';
import { formatCentavos, shortPesos } from './money';
import type { LimitWarnings } from './preferences';
import { limitUses, type LimitUse, type Limits } from './quick-adds';

// Early warnings: once each time a limit repeats, right after the expense that reached the mark.

export const NO_WARNINGS: LimitWarnings = { at80: false, at90: false, categories: false };
export const warningsOn = ({ at80, at90 }: LimitWarnings) => at80 || at90;

/** say() holds no amount while money is hidden. keys are what was reached, so it is not said again. */
export type Warning = { say: (hidden: boolean) => string; keys: string[] };

// Whole numbers, so a mark is never missed or early by a centavo.
const reached = (centavos: number, limit: number, mark: number) => BigInt(centavos) * 100n >= BigInt(limit) * BigInt(mark);

function markOf(use: LimitUse, added: number, settings: LimitWarnings, shown: ReadonlySet<string>) {
  const { limitCentavos: limit, spentCentavos: spent } = use, before = spent - added;
  // Without room there is nothing to be early for. Over the limit has its own words.
  if (limit <= 0 || before > limit) return null;
  const marks = [settings.at80 && 80, settings.at90 && 90].filter(mark => mark !== false)
    .filter(mark => reached(spent, limit, mark) && !reached(before, limit, mark));
  const fresh = marks.filter(mark => !shown.has(`${use.key}/${mark}`));
  if (!fresh.length) return null;
  const name = use.category ? `${use.category} limit` : 'limit', left = limit - spent;
  // All that was passed counts as said, so a later expense never brings a lower mark.
  return { keys: marks.map(mark => `${use.key}/${mark}`), say: (hidden: boolean) => left < 0
    ? hidden ? `Over your ${name}.` : `${shortPesos(-left)} over your ${name}.`
    : left === 0 ? `All of your ${name} is used.`
    : `${Math.max(...fresh)}% of ${name} used.${hidden ? '' : ` ${formatCentavos(left)} left.`}` };
}

/** What to say after an expense, or null. `data` holds the expense already. */
export function limitWarning({ data, record, limits, settings, shown, lowAmounts }: {
  data: Ledger; record: Transaction; limits: Limits; settings: LimitWarnings; shown: readonly string[]; lowAmounts: readonly LowAmount[];
}): Warning | null {
  const said: Warning['say'][] = [], keys: string[] = [], known = new Set(shown);
  if (warningsOn(settings)) for (const use of limitUses(data, record, limits)) {
    if (use.category && !settings.categories) continue;
    const mark = markOf(use, record.amountCentavos, settings, known);
    if (mark) { said.push(mark.say); keys.push(...mark.keys); }
  }
  const low = lowAmounts.find(item => item.walletId === record.walletId && item.warn), wallet = low && sharedBalances(data).wallets.find(item => item.id === record.walletId);
  if (low && wallet && wallet.balanceCentavos < low.amountCentavos && wallet.balanceCentavos + record.amountCentavos >= low.amountCentavos) said.push(hidden => hidden ? `${wallet.name} is low.` : `${wallet.name} is below ${shortPesos(low.amountCentavos)}.`);
  return said.length ? { say: hidden => said.map(say => say(hidden)).join(' '), keys } : null;
}

/** The low amount of a wallet that is under it now, or null. */
export function lowNow(lowAmounts: readonly LowAmount[] | null, wallet: { id: string; balanceCentavos: number; configured: boolean }): number | null {
  const low = wallet.configured ? lowAmounts?.find(item => item.walletId === wallet.id && item.warn) : undefined;
  return low && wallet.balanceCentavos < low.amountCentavos ? low.amountCentavos : null;
}
