#!/usr/bin/env node
// Pravi plan provjera (REQ-SW-1465): `node ci/plan.mjs --base origin/dev` za izmjene grane, `--sve` za sve.
import { appendFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LEVELS, listChanges } from './alati/fajlovi.mjs';
import { buildGraph } from './alati/graf.mjs';
import { planChanges, planEverything } from './alati/izbor.mjs';

const { values } = parseArgs({ options: {
  base: { type: 'string', default: 'origin/dev' }, sve: { type: 'boolean', default: false }, izlaz: { type: 'string' }
} });

const plan = values.sve ? planEverything(buildGraph(), 'traženo je sve') : planChanges(listChanges(values.base));
const total = buildGraph().files;
const count = (level) => [...total].filter((file) => file.startsWith(`backend/test/${level}/`) && file.endsWith('.test.js')).length;

const summary = [
  '### Plan provjera', '',
  plan.all ? `Pokreće se sve: ${plan.reason}.` : `Izmijenjenih fajlova: ${plan.changed.length}. Pokreće se samo ono na šta utiču.`, '',
  '| Provjera | Obim |', '| --- | --- |',
  ...LEVELS.map((level) => `| Testovi: ${level} | ${plan.tests[level].length} od ${count(level)} fajlova |`),
  `| Statička analiza | ${plan.lint.length} JS, ${plan.shell.length} sh, ${plan.python.length} py${plan.workflows ? ', workflow-i' : ''} |`,
  `| Build igre | ${plan.build ? 'da' : 'ne treba'} |`,
  `| Dokumentacija | ${plan.docs ? 'da' : 'ne treba'} |`
].join('\n');

console.log(summary);
if (values.izlaz) writeFileSync(values.izlaz, JSON.stringify(plan, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
if (process.env.GITHUB_OUTPUT) {
  const outputs = {
    dijelovi: JSON.stringify(plan.shards), testovi: plan.shards.length > 0, build: plan.build, docs: plan.docs,
    staticka: plan.lint.length + plan.shell.length + plan.python.length > 0 || plan.workflows
  };
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
}
