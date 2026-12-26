#!/usr/bin/env node
// Pokreće testove po nivoima (REQ-SW-1465):
//   node ci/testovi.mjs                      svi nivoi
//   node ci/testovi.mjs unit qa              izabrani nivoi
//   node ci/testovi.mjs --izmjene            samo testovi na koje utiču izmjene grane (osnova: --base origin/dev)
//   node ci/testovi.mjs qa --plan plan.json --dio 1/2 --izvjestaj junit.xml --pokrivenost
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { LEVELS, ROOT, levelOf, listChanges, listRepositoryFiles } from './alati/fajlovi.mjs';
import { planChanges } from './alati/izbor.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  base: { type: 'string', default: 'origin/dev' }, dio: { type: 'string', default: '1/1' },
  izmjene: { type: 'boolean', default: false }, izvjestaj: { type: 'string' },
  plan: { type: 'string' }, pokrivenost: { type: 'boolean', default: false }
} });

const levels = positionals.length ? positionals : LEVELS;
const unknown = levels.filter((level) => !LEVELS.includes(level));
if (unknown.length) {
  console.error(`Nepoznat nivo: ${unknown.join(', ')}. Nivoi su ${LEVELS.join(', ')}.`);
  process.exit(1);
}

function selectTests() {
  if (values.plan) return JSON.parse(readFileSync(values.plan, 'utf8')).tests;
  if (values.izmjene) return planChanges(listChanges(values.base)).tests;
  const files = listRepositoryFiles().sort();
  return Object.fromEntries(LEVELS.map((level) => [level, files.filter((file) => levelOf(file) === level)]));
}

// Svaki n-ti fajl ide u isti dio, pa se srodni spori testovi (isti početak imena) raspodijele.
const [part, total] = values.dio.split('/').map(Number);
if (!(part >= 1 && total >= part)) {
  console.error('Dio se piše kao redni broj i ukupan broj, npr. --dio 1/2.');
  process.exit(1);
}
const tests = selectTests();
const files = levels.flatMap((level) => tests[level]).filter((_, index) => index % total === part - 1);
if (!files.length) {
  console.log('Izmjene ne utiču ni na jedan test izabranog nivoa.');
  process.exit(0);
}

console.log(`Pokreće se ${files.length} fajlova sa testovima (${levels.join(', ')}; dio ${part}/${total}).`);
const args = ['--test', `--test-reporter=${process.env.CI ? 'dot' : 'spec'}`, '--test-reporter-destination=stdout'];
if (process.env.CI) args.push('--test-reporter=./ci/alati/greske.mjs', '--test-reporter-destination=stderr');
if (values.izvjestaj) args.push('--test-reporter=junit', `--test-reporter-destination=${path.resolve(values.izvjestaj)}`);
if (values.pokrivenost) args.push('--experimental-test-coverage', '--test-coverage-exclude=backend/test/**', '--test-coverage-exclude=ci/**',
  '--test-reporter=./ci/alati/pokrivenost.mjs', '--test-reporter-destination=pokrivenost.txt');

const run = spawnSync(process.execPath, [...args, ...files], { cwd: ROOT, stdio: 'inherit' });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
