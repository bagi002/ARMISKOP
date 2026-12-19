import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { CONTROL_OPTIONS, describeController } from '../../frontend/src/utils/kinSupportUi.js';
import { describeControl } from '../../frontend/src/utils/memberStanceUi.js';

// REQ-SW-1130, REQ-SW-1132, REQ-SW-1133: završna provjera migracije na Politički atlas.
const SRC = fileURLToPath(new URL('../../frontend/src/', import.meta.url));
const read = (relative) => readFileSync(join(SRC, relative), 'utf8');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(SRC);
const codeFiles = files.filter((path) => /\.(js|jsx)$/.test(path));
const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('nijedan fajl sa kodom u frontendu nema više od 200 linija', () => {
  const oversized = codeFiles
    .map((path) => ({ path: path.slice(SRC.length), lines: readFileSync(path, 'utf8').split('\n').length - 1 }))
    .filter((entry) => entry.lines > 200);
  assert.deepEqual(oversized, []);
});

test('stilovi ne animiraju "all": prelaz navodi svojstva koja se mijenjaju', () => {
  const offenders = files.filter((path) => path.endsWith('.css') && /transition:\s*all\b/.test(readFileSync(path, 'utf8')));
  assert.deepEqual(offenders.map((path) => path.slice(SRC.length)), []);
});

test('sistemsko smanjeno kretanje gasi animacije u cijeloj igri, kao i izbor iz Podešavanja', () => {
  const tokens = read('styles/ui-tokens.css');
  const block = tokens.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(block, /\*,\s*\*::before,\s*\*::after \{/);
  assert.match(block, /animation: none !important;/);
  assert.match(block, /transition: none !important;/);
  assert.match(block, /scroll-behavior: auto !important;/);
  assert.match(tokens, /:root\[data-motion='reduced'\] \*/);
});

test('učitavanje i ponovni pokušaj imaju dijakritiku u cijelom frontendu', () => {
  const offenders = codeFiles.filter((path) => /Ucitavanje|Pokusaj ponovo/.test(withoutComments(readFileSync(path, 'utf8'))));
  assert.deepEqual(offenders.map((path) => path.slice(SRC.length)), []);
});

test('Samostalna i Mrežna igra: države bez igrača vodi njihova vlada, ne "AI"', () => {
  assert.equal(describeControl({ hasPlayer: false }).label, 'Vlada države');
  assert.equal(describeControl({ hasPlayer: true }).label, 'Igrač');
  assert.equal(describeController('ai'), 'Vodi njena vlada');
  assert.equal(describeController('nepoznato'), 'Vodi njena vlada');
  const sources = [
    'utils/kinSupportUi.js',
    'utils/memberStanceUi.js',
    'utils/stateCommandUi.js',
    'utils/simulationMarketHistoryUi.js',
    'utils/confederationBudgetRequestUi.js',
    'components/kin/KinSupportPanel.jsx',
    'components/kin/KinRequestsSection.jsx',
    'components/kin/KinMovementSection.jsx',
    'components/kin/KinMovementList.jsx',
    'components/companies/CompanyDetailView.jsx',
    'components/companies/CompanyAgentSection.jsx'
  ];
  for (const file of sources) assert.doesNotMatch(withoutComments(read(file)), /\bAI\b/, file);
  for (const option of CONTROL_OPTIONS) assert.doesNotMatch(`${option.label} ${option.hint}`, /\bAI\b/);
});

test('ljuske stranica Središta koriste ijekavicu sa dijakritikom', () => {
  const pages = {
    'pages/SimulationCitiesPage.jsx': ['Nazad na Središte', 'Učitavanje'],
    'pages/SimulationFactoriesPage.jsx': ['Nazad na Središte', 'Učitavanje'],
    'pages/SimulationDiplomacyPage.jsx': ['Pošalji ponudu']
  };
  for (const [file, phrases] of Object.entries(pages)) {
    const source = withoutComments(read(file));
    for (const phrase of phrases) assert.ok(source.includes(phrase), `${file}: ${phrase}`);
    assert.doesNotMatch(source, /Nazad na Srediste|Posalji ponudu|Pretrazi/, file);
  }
});
