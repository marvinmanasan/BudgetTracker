// Generates Bulsa's interaction sounds from plain math: filtered noise "ticks", small damped bodies
// and one struck chime. No recordings, samples or third-party sound files are used, so the sounds
// are original to this project and covered by its LICENSE. Run: node scripts/generate-sounds.cjs
//
// Style: quiet and refined, like a quality switch or a felt key. Controls are short, mostly unpitched
// ticks with no melody. Only the two outcomes carry a gentle tone (success) or a muted knock (error).
const fs = require('node:fs');
const path = require('node:path');

const RATE = 22050; // samples per second: plenty for short, soft cues and keeps files small

// Seeded random numbers, so every run writes the same bytes and `--check` can compare them.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1;
  };
}

// One-pole low-pass step: `cutoff` is in Hz and may change per sample (used for the open/close sweep).
const smoothing = cutoff => 1 - Math.exp(-2 * Math.PI * cutoff / RATE);

// A short burst of noise shaped into a soft tick. `low`..`high` sets its colour (Hz);
// two passes of each filter round the edges so it sounds like felt or wood, not static.
function tick({ at = 0, length, low, high, decay, level, seed, sweep }) {
  const noise = random(seed);
  let hp1 = 0, hp2 = 0, lp1 = 0, lp2 = 0;
  return (i, t) => {
    const local = t - at;
    if (local < 0 || local > length) return 0;
    const x = noise();
    const a = smoothing(low);
    hp1 += a * (x - hp1); hp2 += a * (hp1 - hp2);
    const cutoff = sweep ? sweep(local / length) : high;
    const b = smoothing(cutoff);
    lp1 += b * ((x - hp2) - lp1); lp2 += b * (lp1 - lp2);
    return level * envelope(local, length, decay) * lp2;
  };
}

// A small damped tone that gives a tick weight ("thock"). `glide` bends the pitch slightly over its life.
function body({ at = 0, frequency, length, decay, level, glide = 1, partials = [[1, 1]] }) {
  let phase = 0;
  return (i, t) => {
    const local = t - at;
    if (local < 0 || local > length) return 0;
    const f = frequency * Math.pow(glide, local / length);
    phase += 2 * Math.PI * f / RATE;
    // Higher partials fade faster, as on a struck bar or glass.
    const tone = partials.reduce((sum, [ratio, gain]) => sum + gain * Math.exp(-local * decay * (ratio - 1) * 0.8) * Math.sin(phase * ratio), 0);
    return level * envelope(local, length, decay) * tone;
  };
}

// Near-instant rise, exponential fall, and a short fade so every cue ends exactly at zero (no click).
function envelope(local, length, decay) {
  const attack = Math.min(1, local / 0.0008);
  const tail = Math.max(0, Math.min(1, (length - local - 0.0002) / 0.004)); // reaches zero 0.2 ms early
  return attack * Math.exp(-local * decay) * tail;
}

// `extra`: one more sample so each refined cue lands on its final zero. Classic keeps 0 to stay byte-identical.
function wav(parts, seconds, extra = 1) {
  const count = Math.round(RATE * seconds) + extra;
  const data = Buffer.alloc(count * 2);
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    const value = Math.max(-1, Math.min(1, parts.reduce((sum, play) => sum + play(i, t), 0)));
    data.writeInt16LE(Math.round(value * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

// Soft struck partials for the success chime: fundamental, a quiet octave and a faint twelfth.
const BELL = [[1, 1], [2.0, 0.22], [3.0, 0.06]];

const sounds = {
  // Controls: one short tick each, no melody.
  'tap.wav': wav([
    tick({ length: 0.03, low: 350, high: 2600, decay: 150, level: 0.9, seed: 1 }),
    body({ frequency: 310, length: 0.03, decay: 120, level: 0.07 }),
  ], 0.03),
  'tab.wav': wav([tick({ length: 0.022, low: 900, high: 4200, decay: 210, level: 0.75, seed: 2 })], 0.022),
  'selection.wav': wav([tick({ length: 0.02, low: 1300, high: 5200, decay: 240, level: 0.7, seed: 3 })], 0.02),
  // A switch: a crisp click, then a softer settle 26 ms later.
  'toggle.wav': wav([
    tick({ length: 0.02, low: 1100, high: 4800, decay: 260, level: 0.7, seed: 4 }),
    tick({ at: 0.026, length: 0.02, low: 600, high: 3000, decay: 280, level: 0.45, seed: 5 }),
  ], 0.046),
  // Typing stays quietest; backspace is a little darker.
  'typing.wav': wav([tick({ length: 0.014, low: 1800, high: 6000, decay: 380, level: 0.42, seed: 6 })], 0.014),
  'backspace.wav': wav([tick({ length: 0.016, low: 600, high: 2800, decay: 340, level: 0.45, seed: 7 })], 0.016),
  // Open/close: a soft air movement that brightens (open) or darkens (close), with a light seat tick.
  'open.wav': wav([
    tick({ length: 0.075, low: 300, high: 0, decay: 18, level: 0.38, seed: 8, sweep: p => 700 + 2600 * p }),
    tick({ at: 0.06, length: 0.02, low: 1200, high: 4500, decay: 260, level: 0.45, seed: 9 }),
  ], 0.08),
  'close.wav': wav([
    tick({ length: 0.02, low: 1200, high: 4500, decay: 260, level: 0.45, seed: 10 }),
    tick({ at: 0.005, length: 0.07, low: 300, high: 0, decay: 30, level: 0.34, seed: 11, sweep: p => 3300 - 2600 * p }),
  ], 0.075),
  // Delete: a low, soft "thock". Undo: the same weight, bending up instead of down.
  'delete.wav': wav([
    tick({ length: 0.05, low: 200, high: 1800, decay: 75, level: 0.5, seed: 12 }),
    body({ frequency: 240, glide: 0.8, length: 0.07, decay: 55, level: 0.18 }),
  ], 0.07),
  'undo.wav': wav([
    tick({ length: 0.04, low: 300, high: 2400, decay: 95, level: 0.46, seed: 13 }),
    body({ frequency: 230, glide: 1.25, length: 0.065, decay: 55, level: 0.17 }),
  ], 0.065),
  // Saved: one gentle struck chime (G5 and D6 together, a soft fifth), with a felt mallet tick.
  'success.wav': wav([
    tick({ length: 0.012, low: 800, high: 4000, decay: 300, level: 0.28, seed: 14 }),
    body({ frequency: 783.99, length: 0.42, decay: 9, level: 0.2, partials: BELL }),
    body({ at: 0.012, frequency: 1174.66, length: 0.4, decay: 10, level: 0.12, partials: BELL }),
  ], 0.42),
  // Could not save: two low, muted knocks. Serious but calm, no falling melody.
  'error.wav': wav([
    tick({ length: 0.05, low: 150, high: 1400, decay: 70, level: 0.6, seed: 15 }),
    body({ frequency: 220, glide: 0.92, length: 0.08, decay: 45, level: 0.24, partials: [[1, 1], [2, 0.3]] }),
    tick({ at: 0.11, length: 0.05, low: 150, high: 1300, decay: 70, level: 0.52, seed: 16 }),
    body({ at: 0.11, frequency: 205, glide: 0.92, length: 0.08, decay: 45, level: 0.21, partials: [[1, 1], [2, 0.3]] }),
  ], 0.19),
};

// Classic: the original build 21 sounds, kept as a Sound style choice. Pitched sine notes with a
// soft second harmonic. Do not retune: `--check` keeps these files byte-identical to what shipped.
function note(frequency, start, length, level) {
  return (i, t) => {
    const local = t - start;
    if (local < 0 || local > length) return 0;
    const attack = Math.min(1, local / 0.006);
    const decay = Math.exp(-local * 18);
    const tail = Math.min(1, (length - local) / 0.02);
    const tone = Math.sin(2 * Math.PI * frequency * local) + 0.18 * Math.sin(4 * Math.PI * frequency * local);
    return level * attack * decay * tail * tone;
  };
}
const classic = (notes, seconds) => wav(notes, seconds, 0);
const classicSounds = {
  'open.wav': classic([note(575, 0, 0.09, 0.15), note(820, 0.025, 0.085, 0.12)], 0.11),
  'close.wav': classic([note(820, 0, 0.09, 0.14), note(575, 0.025, 0.085, 0.12)], 0.11),
  'delete.wav': classic([note(360, 0, 0.09, 0.16)], 0.09),
  'undo.wav': classic([note(480, 0, 0.075, 0.14), note(690, 0.025, 0.075, 0.12)], 0.10),
  'toggle.wav': classic([note(900, 0, 0.065, 0.15)], 0.065),
  'tap.wav': classic([note(530, 0, 0.065, 0.18)], 0.065),
  'tab.wav': classic([note(680, 0, 0.08, 0.17)], 0.08),
  'selection.wav': classic([note(760, 0, 0.07, 0.15)], 0.07),
  'typing.wav': classic([note(880, 0, 0.045, 0.085)], 0.045),
  'backspace.wav': classic([note(420, 0, 0.05, 0.08)], 0.05),
  'success.wav': classic([note(659.25, 0, 0.17, 0.28), note(987.77, 0.07, 0.19, 0.24)], 0.27),
  'error.wav': classic([note(293.66, 0, 0.18, 0.3), note(220.0, 0.09, 0.2, 0.28)], 0.3),
};

// Loudest 10 ms of a file, as RMS: a simple stand-in for how loud a short cue feels.
function loudness(file) {
  const window = Math.round(RATE * 0.01);
  let best = 0;
  for (let start = 44; start + window * 2 <= file.length; start += window * 2) {
    let sum = 0;
    for (let i = 0; i < window; i++) sum += (file.readInt16LE(start + i * 2) / 32767) ** 2;
    best = Math.max(best, Math.sqrt(sum / window));
  }
  return best;
}

const level = {};
for (const [set, files] of [['', sounds], ['classic', classicSounds]]) {
const folder = path.join(__dirname, '..', 'assets', 'sounds', set);
fs.mkdirSync(folder, { recursive: true });
for (const [name, bytes] of Object.entries(files)) {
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
    if (!set) assert.equal(file.readInt16LE(file.length - 2), 0, name + ' ends at silence (no click)');
  } else {
    fs.writeFileSync(target, bytes);
  }
  if (!set) level[name] = loudness(bytes);
  console.log(`${set || 'refined'}/${name}: ${bytes.length} bytes, ${Math.round((bytes.length - 44) / 2 / RATE * 1000)} ms, loudness ${loudness(bytes).toFixed(3)}`);
}
}

// Typing is the quietest cue, controls sit in the middle, and outcomes are clearly the loudest.
if (process.argv.includes('--check')) {
  const assert = require('node:assert/strict');
  const quiet = ['typing.wav', 'backspace.wav'];
  const outcomes = ['success.wav', 'error.wav'];
  const controls = Object.keys(sounds).filter(name => !quiet.includes(name) && !outcomes.includes(name));
  const loudestQuiet = Math.max(...quiet.map(name => level[name]));
  const quietestControl = Math.min(...controls.map(name => level[name]));
  const loudestControl = Math.max(...controls.map(name => level[name]));
  const quietestOutcome = Math.min(...outcomes.map(name => level[name]));
  assert(loudestQuiet < quietestControl, 'typing cues are quieter than every control cue');
  assert(loudestControl < quietestOutcome, 'outcome cues are louder than every control cue');
  console.log('Sound checks passed: reproducible PCM, no clipping, silent endings, typing < controls < outcomes.');
}
