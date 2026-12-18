// Generates Bulsa's interaction sounds from plain math (sine tones with a soft envelope).
// No recordings, samples or third-party sound files are used, so the sounds are original to
// this project and covered by its LICENSE. Run: node scripts/generate-sounds.cjs
const fs = require('node:fs');
const path = require('node:path');

const RATE = 22050; // samples per second: plenty for short, soft tones and keeps files small

// One soft, rounded note: quick 6 ms fade-in, then a smooth exponential fade-out.
// A quiet second harmonic gives it a gentle "wooden" warmth instead of a pure beep.
function note(frequency, start, length, level) {
  return t => {
    const local = t - start;
    if (local < 0 || local > length) return 0;
    const attack = Math.min(1, local / 0.006);
    const decay = Math.exp(-local * 18);
    const tail = Math.min(1, (length - local) / 0.02); // ends exactly at zero (no click)
    const tone = Math.sin(2 * Math.PI * frequency * local) + 0.18 * Math.sin(4 * Math.PI * frequency * local);
    return level * attack * decay * tail * tone;
  };
}

function wav(notes, seconds) {
  const count = Math.round(RATE * seconds);
  const data = Buffer.alloc(count * 2);
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    const value = Math.max(-1, Math.min(1, notes.reduce((sum, play) => sum + play(t), 0)));
    data.writeInt16LE(Math.round(value * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const sounds = {
  'open.wav': wav([note(575, 0, 0.09, 0.15), note(820, 0.025, 0.085, 0.12)], 0.11),
  'close.wav': wav([note(820, 0, 0.09, 0.14), note(575, 0.025, 0.085, 0.12)], 0.11),
  'delete.wav': wav([note(360, 0, 0.09, 0.16)], 0.09),
  'undo.wav': wav([note(480, 0, 0.075, 0.14), note(690, 0.025, 0.075, 0.12)], 0.10),
  'toggle.wav': wav([note(900, 0, 0.065, 0.15)], 0.065),
  'tap.wav': wav([note(530, 0, 0.065, 0.18)], 0.065),
  'tab.wav': wav([note(680, 0, 0.08, 0.17)], 0.08),
  'selection.wav': wav([note(760, 0, 0.07, 0.15)], 0.07),
  'typing.wav': wav([note(880, 0, 0.045, 0.085)], 0.045),
  'backspace.wav': wav([note(420, 0, 0.05, 0.08)], 0.05),
  // Saved: two rising notes (E5 then B5), light and short.
  'success.wav': wav([note(659.25, 0, 0.17, 0.28), note(987.77, 0.07, 0.19, 0.24)], 0.27),
  // Could not save: two falling, lower and softer notes (D4 then A3).
  'error.wav': wav([note(293.66, 0, 0.18, 0.3), note(220.0, 0.09, 0.2, 0.28)], 0.3),
};

const folder = path.join(__dirname, '..', 'assets', 'sounds');
fs.mkdirSync(folder, { recursive: true });
for (const [name, bytes] of Object.entries(sounds)) {
  const target = path.join(folder, name);
  if (process.argv.includes('--check')) {
    const assert = require('node:assert/strict');
    const file = fs.readFileSync(target);
    assert.deepEqual(file, bytes, name + ' is reproducible');
    assert.equal(file.toString('ascii', 0, 4), 'RIFF');
    assert.equal(file.readUInt32LE(4), file.length - 8);
    assert.equal(file.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(file.readUInt16LE(20), 1);
    assert.equal(file.readUInt16LE(22), 1);
    assert.equal(file.readUInt32LE(24), RATE);
    assert.equal(file.readUInt16LE(34), 16);
    assert.equal(file.toString('ascii', 36, 40), 'data');
    assert.equal(file.readUInt32LE(40), file.length - 44);
    assert.equal((file.length - 44) % 2, 0);
    let peak = 0;
    for (let offset = 44; offset < file.length; offset += 2) {
      peak = Math.max(peak, Math.abs(file.readInt16LE(offset)));
    }
    assert(peak > 0 && peak < 32767, name + ' has sound without clipping');
  } else {
    fs.writeFileSync(target, bytes);
  }
  console.log(`${name}: ${bytes.length} bytes`);
}
