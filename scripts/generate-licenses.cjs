// Builds src/constants/licenses.json: the open-source packages that ship inside the app,
// with their license names, copyright lines and license texts, for the in-app
// "Credits and Licenses" screen. Only packages found in the real Android bundle are listed.
//
// Run after adding, removing or updating a package:
//   npx expo export --platform android --source-maps --output-dir <temp folder>
//   node scripts/generate-licenses.cjs <temp folder>
const fs = require('node:fs');
const path = require('node:path');

const out = process.argv[2];
if (!out) { console.error('Usage: node scripts/generate-licenses.cjs <export folder with source maps>'); process.exit(1); }
const jsFolder = path.join(out, '_expo', 'static', 'js', 'android');
const mapFile = fs.readdirSync(jsFolder).find(name => name.endsWith('.map'));
if (!mapFile) { console.error('No source map found. Export with --source-maps.'); process.exit(1); }
const sources = JSON.parse(fs.readFileSync(path.join(jsFolder, mapFile), 'utf8')).sources;

const root = path.resolve(__dirname, '..');
// Package folders used by the bundle (nested copies kept apart, since versions can differ).
const folders = new Set();
for (const source of sources) {
  const normal = source.replace(/\\/g, '/').replace(/^\/+/, ''); // paths are relative to the project
  const at = normal.lastIndexOf('node_modules/');
  if (at < 0) continue;
  const parts = normal.slice(at + 'node_modules/'.length).split('/');
  const name = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
  const folder = path.resolve(root, normal.slice(0, at) + 'node_modules/' + name);
  if (fs.existsSync(path.join(folder, 'package.json'))) folders.add(folder);
}

// Ships as assets/fonts/figtree-peso-600.ttf (see generate-peso-font.cjs), so the bundle does not name its package.
folders.add(path.join(root, 'node_modules/@expo-google-fonts/figtree'));

const LICENSE_FILE = /^(licen[cs]e|copying)(\.(md|txt))?$/i;
const COPYRIGHT = /^\s*(copyright\b|\(c\)|©)/i;
// Copyright holders for packages that ship without their own license file. Checked by hand:
// the @react-native packages come from the react-native repository (its LICENSE names Meta);
// (Used only when a package has no license file of its own.)
const KNOWN_COPYRIGHT = {
  '@react-native/': ['Copyright (c) Meta Platforms, Inc. and affiliates.'],
};
// Extra notices added to what the package's own license file says. The Material Symbols font
// is Google's, released under Apache-2.0 (LICENSE_FONT in the package; its code is MIT).
const EXTRA_NOTICES = {
  '@expo-google-fonts/material-symbols': ['Material Symbols font: Copyright Google LLC (Apache-2.0)'],
  '@expo-google-fonts/bitter': ['Bitter font: Copyright 2011 The Bitter Project Authors (https://github.com/solmatas/BitterPro) with Reserved Font Name "Bitter Pro" (OFL-1.1)'],
  '@expo-google-fonts/familjen-grotesk': ['Familjen Grotesk font: Copyright 2021 The Familjen Grotesk Project Authors (https://github.com/Familjen-Sthlm/Familjen-Grotesk) (OFL-1.1)'],
  '@expo-google-fonts/figtree': ['Figtree font: Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree) (OFL-1.1). Bulsa added a peso sign to it.'],
  '@expo-google-fonts/noto-emoji': ['Noto Emoji font: Copyright 2013 Google LLC (OFL-1.1)'],
};
const texts = {};
const packages = new Map();
// Drops copyright lines and joins each paragraph's hard-wrapped lines, so the text wraps to the phone screen.
const clean = content => content.split('\n').filter(line => !COPYRIGHT.test(line)).join('\n')
  .split(/\n\s*\n/).map(paragraph => paragraph.split('\n').map(line => line.trim()).filter(Boolean).join(' ')).filter(Boolean).join('\n\n');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
for (const folder of folders) {
  const info = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  const license = typeof info.license === 'string' ? info.license : info.license?.type ?? 'See package';
  // "MIT AND Apache-2.0" means both apply: keep each license's text once.
  const ids = license.replace(/[()]/g, '').split(/\s+(?:AND|OR)\s+/);
  const names = fs.readdirSync(folder);
  const file = names.find(name => LICENSE_FILE.test(name));
  const content = file ? read(path.join(folder, file)) : '';
  // One shared text per license, without the copyright lines (each package keeps its own).
  if (content && !texts[ids[0]]) texts[ids[0]] = clean(content);
  // Font packages are "MIT AND <font license>": the font's own text is in LICENSE_FONT.
  if (names.includes('LICENSE_FONT') && !texts[ids[1]]) texts[ids[1]] = clean(read(path.join(folder, 'LICENSE_FONT')));
  const found = content.split('\n').filter(line => COPYRIGHT.test(line)).map(line => line.trim());
  const known = Object.entries(KNOWN_COPYRIGHT).find(([prefix]) => info.name === prefix || (prefix.endsWith('/') && info.name.startsWith(prefix)))?.[1];
  const author = typeof info.author === 'string' ? info.author : info.author?.name;
  const key = `${info.name}@${info.version}`;
  if (!packages.has(key)) packages.set(key, {
    name: info.name, version: info.version, license, ids,
    copyright: [...(found.length ? new Set(found) : known ?? (author ? [`Copyright (c) ${author.replace(/\s*<[^>]*>/, '')}`] : [])), ...(EXTRA_NOTICES[info.name] ?? [])],
  });
}

const missing = [...new Set([...packages.values()].flatMap(p => p.ids))].filter(id => !texts[id]);
if (missing.length) console.warn('No license text found for:', missing.join(', '));
const result = {
  packages: [...packages.values()].sort((a, b) => a.name.localeCompare(b.name)),
  texts: Object.fromEntries(Object.entries(texts).sort(([a], [b]) => a.localeCompare(b))),
};
// Keep the native Android list made by generate-native-licenses.cjs.
const target = path.join(root, 'src', 'constants', 'licenses.json');
const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : {};
if (previous.native) Object.assign(result, { native: previous.native, notices: previous.notices ?? {} });
fs.writeFileSync(target, JSON.stringify(result, null, 1) + '\n');
const counts = {};
for (const item of result.packages) counts[item.license] = (counts[item.license] ?? 0) + 1;
console.log(`${result.packages.length} packages:`, counts);
console.log('Without a copyright line:', result.packages.filter(p => !p.copyright.length).map(p => p.name).join(', ') || 'none');
