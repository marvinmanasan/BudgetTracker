// A counter that goes up on every database write (see database.ts). Shared data copies
// remember the counter value they were read at, so a screen re-reads only after a save,
// never on a plain tab switch. No imports: safe to use from storage and hooks alike.
let version = 0;

export function bumpDataVersion() { version++; }
export function dataVersion() { return version; }
