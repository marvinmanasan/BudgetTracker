/** An amount, or a sum such as "45+30.50". A plus at the end is not finished yet and does not count. */
export function parseAmountToCentavos(input: string): number | null {
  const parts = input.trim().replace(/\s*\+$/, "").split("+");
  let total = 0;
  for (const part of parts) {
    const centavos = parsePart(part);
    if (centavos === null) return null;
    total += centavos;
  }
  return Number.isSafeInteger(total) ? total : null;
}

function parsePart(input: string): number | null {
  const typed = input.trim();
  if (typed === "") {
    return null;
  }
  // Commas are accepted only as thousands separators, so "1,5" is refused instead of guessed.
  const trimmed = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(typed) ? typed.replaceAll(",", "") : typed;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  // Convert the digits separately so decimal floating-point rounding cannot lose a centavo.
  const [whole, fraction = ""] = trimmed.split(".");
  const centavos = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos)) {
    return null;
  }
  return centavos;
}

// One shared formatter for the peso digits (same output as toLocaleString("en-PH"), without
// building a new formatter for every amount shown).
const pesoDigits = new Intl.NumberFormat("en-PH");

export function formatCentavos(centavos: number | bigint): string {
  if (typeof centavos === 'bigint') {
    const digits = String(centavos < 0n ? -centavos : centavos).padStart(3, '0');
    const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${centavos < 0n ? '-' : ''}₱${whole}.${digits.slice(-2)}`;
  }
  if (!Number.isSafeInteger(centavos)) throw new Error("Expected whole, safe centavos.");
  const absolute = Math.abs(centavos);
  const whole = pesoDigits.format(Math.trunc(absolute / 100));
  const fraction = String(absolute % 100).padStart(2, "0");
  return `${centavos < 0 ? "-" : ""}₱${whole}.${fraction}`;
}

export function spendingLimitStatus(remaining: number): string {
  if (remaining === 0) return 'At Your Limit';
  return remaining < 0
    ? `${formatCentavos(-remaining)} Over Limit`
    : `${formatCentavos(remaining)} Left to Spend`;
}

/** A part of a whole for reading, such as "88%". Rounds down, so it never says 100% early, and shows "<1%" for a tiny part. */
export function percentLabel(part: number, whole: number): string {
  if (!Number.isSafeInteger(part) || part < 0 || !Number.isSafeInteger(whole) || whole < 0) throw new Error('Expected nonnegative safe centavo values.');
  if (whole === 0) return '';
  const percent = BigInt(part) * 100n / BigInt(whole);
  return percent === 0n && part > 0 ? '<1%' : `${percent}%`;
}

export function spendingLimitProgressPercent(spent: number, limit: number): number {
  if (!Number.isSafeInteger(spent) || spent < 0 || !Number.isSafeInteger(limit) || limit < 0) {
    throw new Error('Expected nonnegative safe centavo values.');
  }
  if (limit === 0) return spent === 0 ? 0 : 100;
  const capped = Math.min(spent, limit);
  return Number((BigInt(capped) * 100n + BigInt(limit) / 2n) / BigInt(limit));
}

export function spendingPlanResult(remaining: number, ended: boolean): string {
  if (ended) {
    if (remaining > 0) return `You spent ${formatCentavos(remaining)} less than planned`;
    if (remaining < 0) return `You spent ${formatCentavos(-remaining)} over your limit`;
    return 'You spent exactly your limit';
  }
  if (remaining > 0) return `${formatCentavos(remaining)} left in this spending plan`;
  if (remaining < 0) return `${formatCentavos(-remaining)} over your limit`;
  return 'You have reached your spending limit';
}

/** "₱45", and "₱45.50" only when there are centavos. For short lines and messages. */
export function shortPesos(centavos: number | bigint): string {
  return formatCentavos(centavos).replace(/\.00$/, '');
}
