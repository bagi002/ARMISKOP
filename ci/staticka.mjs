#!/usr/bin/env node
// Statička analiza (REQ-SW-1465): `--sve`, `--plan plan.json` ili, bez opcija, izmjene grane prema origin/dev.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ROOT, listChanges } from './alati/fajlovi.mjs';
import { buildGraph } from './alati/graf.mjs';
import { planChanges, planEverything } from './alati/izbor.mjs';
import { findMisplacedTests } from './nivoi.mjs';

const { values } = parseArgs({ options: {
  base: { type: 'string', default: 'origin/dev' }, plan: { type: 'string' }, sve: { type: 'boolean', default: false }
} });

function readPlan() {
  if (values.sve) return planEverything(buildGraph(), 'traženo je sve');
  return values.plan ? JSON.parse(readFileSync(values.plan, 'utf8')) : planChanges(listChanges(values.base));
}

const plan = readPlan();
const failed = [];
const skipped = [];

function runTool(name, files, command, args) {
  if (!files) return;
  console.log(`\n▶ ${name}`);
  const run = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });
  // Lokalno alat ne mora biti instaliran; u CI-ju mora.
  if (run.error?.code === 'ENOENT' && !process.env.CI) skipped.push(name);
  else if (run.error || run.status !== 0) failed.push(name);
}

// Spisak ide kroz fajl jer pun pregled ima hiljade putanja, više nego što staje u jednu komandu.
const eslint = fileURLToPath(new URL('./eslint-pokreni.mjs', import.meta.url));
const list = path.join(os.tmpdir(), `armiskop-lint-${process.pid}.json`);
writeFileSync(list, JSON.stringify(plan.lint));

runTool(`ESLint (${plan.lint.length} fajlova)`, plan.lint.length, process.execPath, [eslint, list]);
runTool('shellcheck', plan.shell.length, 'shellcheck', ['--severity=warning', ...plan.shell]);
runTool('ruff', plan.python.length, 'ruff', ['check', '--select=E9,F', ...plan.python]);
runTool('actionlint', plan.workflows, 'actionlint', []);
runTool('Testovi CI alata', plan.all || plan.lint.some((file) => file.startsWith('ci/')), process.execPath,
  ['--test', ...readdirSync(path.join(ROOT, 'ci/test')).map((file) => `ci/test/${file}`)]);

console.log('\n▶ Nivoi testova');
const misplaced = findMisplacedTests();
misplaced.forEach((problem) => console.error(problem));
if (misplaced.length) failed.push('Nivoi testova');

if (skipped.length) console.log(`\nPreskočeno jer alat nije instaliran: ${skipped.join(', ')}.`);
if (failed.length) {
  console.error(`\nStatička analiza nije prošla: ${failed.join(', ')}.`);
  process.exitCode = 1;
} else console.log('\nStatička analiza je prošla.');
