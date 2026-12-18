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
  // Saved: two rising notes (E5 then B5), light and short.
  'success.wav': wav([note(659.25, 0, 0.17, 0.28), note(987.77, 0.07, 0.19, 0.24)], 0.27),
  // Could not save: two falling, lower and softer notes (D4 then A3).
  'error.wav': wav([note(293.66, 0, 0.18, 0.3), note(220.0, 0.09, 0.2, 0.28)], 0.3),
};

const folder = path.join(__dirname, '..', 'assets', 'sounds');
fs.mkdirSync(folder, { recursive: true });
for (const [name, bytes] of Object.entries(sounds)) {
  fs.writeFileSync(path.join(folder, name), bytes);
  console.log(`${name}: ${bytes.length} bytes`);
}
