// The savings motion as drawn: what moves, how long, and nothing when the screen opens.
const assert = require('node:assert/strict'), fs = require('node:fs');
const read = name => fs.readFileSync(`src/components/${name}.tsx`, 'utf8');
const bank = read('alkansya'), ipon = read('ipon-card'), undo = read('savings-undo'), amount = read('alkansya-amount');
assert.match(bank, /COIN_LANDS_MS = 300/); assert.match(bank, /RISE = 230/);
assert.match(bank, /settle = Easing\.bezier\(0\.16, 1, 0\.3, 1\)/);
assert.match(bank, /COIN_FALL = \{ duration: 420, easing: Easing\.bezier\(0\.5, 0, 0\.9, 0\.6\) \}/);
assert.match(bank, /stops = \[0, 0\.2, 0\.92, 1\]/); assert.match(bank, /\[-34, -24, 22, 26\][^\n]*\[1, 1, 0\.4, 0\.2\]/, 'The coin keeps its height until it enters the slot');
assert.match(bank, /LEVEL = \{ duration: 600, easing: settle \}/); assert.match(bank, /BREAK = \{ duration: 700, easing: settle \}/);
assert.match(bank, /-5 \* open\.get\(\)[^\n]*-3\.5 \* open\.get\(\)/); assert.match(bank, /SPILL = \{ duration: 200 \}, SPILL_WAIT = 160/, 'The coins that spill out fade in');
// The small ones on the goals rise too.
assert.match(bank, /MiniAlkansya[\s\S]*withTiming\(level, LEVEL\)[\s\S]*-34 \* up\.get\(\)/);
assert.match(ipon, /PUNCH = \{ duration: 200, easing: Easing\.bezier\(0\.16, 1, 0\.3, 1\) \}, SHOW = \{ duration: 80 \}, SWAP = \{ duration: 200 \}/);
assert.match(undo, /duration: 240, easing: Easing\.bezier\(0\.16, 1, 0\.3, 1\)[^\n]*duration: 160/); assert.match(undo, /useSharedValue\(12\)/);
assert.match(amount, /trim label="Saved"/, 'Round amounts have no cents, as on the coins');
// Only position, scale, rotation and opacity move, and nothing repeats.
for (const text of [bank, ipon, undo]) {
  assert(!/withRepeat|setInterval/.test(text));
  for (const [, style] of text.matchAll(/useAnimatedStyle\(\(\) => (\([\s\S]*?\)\)|\{[\s\S]*?\n  \})\)?;/g)) assert(!/\b(width|height|left|top|margin\w*):/.test(style), style);
}
console.log('Savings motion passed: coin, level, breaking, punch, card start and Undo move as drawn, on transform and opacity only.');
