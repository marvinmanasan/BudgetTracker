/**
 * An exact total of safe whole numbers, however large it gets. BigInt is slow on phones and a
 * long history adds thousands of amounts per save, so plain numbers are added while their sum is
 * exact, and only a sum outside that range moves to a BigInt.
 */
export class ExactSum {
  private rest = 0n;
  private sum = 0;
  /** value must be a safe integer: the caller checks it. */
  add(value: number): void {
    const next = this.sum + value;
    if (Number.isSafeInteger(next)) this.sum = next;
    else { this.rest += BigInt(this.sum); this.sum = value; }
  }
  /** The total, or null when a number cannot hold it exactly. */
  total(): number | null {
    // Without a BigInt part the sum is the total. (+ 0 turns -0 into 0.)
    if (this.rest === 0n) return this.sum + 0;
    const total = Number(this.rest + BigInt(this.sum));
    return Number.isSafeInteger(total) ? total : null;
  }
}
