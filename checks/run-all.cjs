// Runs every check in this folder, a few at a time, and prints the output of each one that fails.
// Give names to run only those: node checks/run-all.cjs money thread
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const helpers = ['run-all.cjs', 'load-typescript.cjs'];
const wanted = process.argv.slice(2).map(name => path.basename(name, '.cjs') + '.cjs');
const checks = fs.readdirSync(__dirname).filter(name => name.endsWith('.cjs') && !helpers.includes(name) && (!wanted.length || wanted.includes(name))).sort();
const unknown = wanted.filter(name => !checks.includes(name));
if (unknown.length || !checks.length) { console.error(`No such check: ${unknown.join(', ')}`); process.exit(1); }
const run = name => new Promise(resolve => {
  const child = spawn(process.execPath, [path.join(__dirname, name)], { cwd: path.join(__dirname, '..') });
  let output = '';
  child.stdout.on('data', text => { output += text; });
  child.stderr.on('data', text => { output += text; });
  child.on('close', code => resolve({ name, code, output }));
});
(async () => {
  const failed = [];
  // The timed checks run alone, so the others do not slow them down.
  const timed = checks.filter(name => name.includes('speed')), queue = checks.filter(name => !timed.includes(name));
  const report = result => { if (result.code) { failed.push(result.name); console.error(`\nFAILED ${result.name}\n${result.output}`); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism())) }, async () => { while (queue.length) report(await run(queue.shift())); }));
  for (const name of timed) { const result = await run(name); report(result); if (!result.code) console.log(result.output.split('\n').filter(line => / ms/.test(line)).join('\n').trim()); }
  if (failed.length) { console.error(`\n${failed.length} of ${checks.length} checks failed: ${failed.join(', ')}`); process.exit(1); }
  console.log(`All ${checks.length} checks passed.`);
})();
