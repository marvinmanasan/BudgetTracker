// Short trips out of Bulsa (a file picker, the share sheet, a quick reply) do not ask again.
export const LOCK_AFTER_MS = 30_000;

/** leftAt and now are Date.now() values. A clock moved back counts as a long time away. */
export function shouldLock(leftAt: number | null, now: number): boolean {
  return leftAt !== null && (now < leftAt || now - leftAt >= LOCK_AFTER_MS);
}
