import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const COMPONENTS = 'frontend/src/components';
const jsx = (dir) => readdirSync(join(root, dir)).filter((name) => name.endsWith('.jsx')).map((name) => `${dir}/${name}`);
const SCOPE = [
  ...jsx(`${COMPONENTS}/procurement`),
  ...jsx(COMPONENTS).filter((rel) => /\/(SimulationMarketView|MarketWeapon\w*|ArmyProcurement\w*|ArmyPendingTenders|ArmyContractAllocation|ArmyTenderPanel)\.jsx$/.test(rel)),
  ...['frontend/src/pages/SimulationMarketPage.jsx'].filter((rel) => existsSync(join(root, rel)))
];

// Task 40 / REQ-SW-634: trziste, tenderi i ugovori na UI kitu.

test('scope 40 obuhvata procurement, market i nabavke vojske', () => {
  assert.ok(SCOPE.length > 30);
  for (const name of ['SimulationMarketView', 'MarketWeaponModal', 'ArmyProcurementPanel', 'ArmyProcurementDetail', 'ArmyTenderPanel']) {
    assert.ok(SCOPE.some((rel) => rel.endsWith(`/${name}.jsx`)), name);
  }
});

test('market komponente nemaju stare klase ni rucne tabele', () => {
  const banned = /\b(panel-card|muted-text|form-message|simulation-form|form-actions|form-grid|empty-state|dash-subhead)\b/;
  for (const rel of SCOPE) {
    const source = read(rel);
    assert.equal(banned.test(source), false, `${rel} ima zabranjenu klasu`);
    assert.equal(/<table\b/.test(source), false, `${rel} ima rucnu tabelu`);
  }
});

test('SimulationMarketView koristi GameTabs sa preimenovanim karticama', () => {
  const view = read(`${COMPONENTS}/SimulationMarketView.jsx`);
  assert.match(view, /GameTabs/);
  for (const label of ['Pregled', 'Ponude', 'Tenderi', 'Pregovori', 'Arhiva', 'Statistika']) assert.match(view, new RegExp(`label: '${label}'`));
});

test('ugovori vojske su DataTable sa detaljem u GamePanel', () => {
  const panel = read(`${COMPONENTS}/ArmyProcurementPanel.jsx`);
  assert.match(panel, /DataTable/);
  assert.match(panel, /GamePanel/);
  assert.match(panel, /<ViewState[\s\S]*?onRetry=\{reload\}/, 'greska ugovora ima ponovni pokusaj (REQ-SW-957)');
  assert.match(read(`${COMPONENTS}/ArmyProcurementDetail.jsx`), /GamePanel/);
  assert.match(read(`${COMPONENTS}/ArmyProcurementColumns.jsx`), /buildArmyProcurementColumns/);
});

test('ObligationsCalendar je GamePanel sa vremenskom linijom', () => {
  const calendar = read(`${COMPONENTS}/procurement/ObligationsCalendar.jsx`);
  assert.match(calendar, /GamePanel/);
  assert.match(calendar, /procurement-timeline/);
});

test('kartice ponude i ugovora su GamePanel', () => {
  assert.match(read(`${COMPONENTS}/market/WeaponOfferCard.jsx`), /GamePanel/);
  assert.match(read(`${COMPONENTS}/procurement/ContractCard.jsx`), /GamePanel/);
  assert.match(read(`${COMPONENTS}/procurement/TenderCard.jsx`), /GamePanel/);
});

test('forme trzista koriste co-fields / co-actions', () => {
  for (const name of ['TenderForm', 'ContractRequestForm', 'NegotiationCounterForm', 'ContractTermsFields', 'ArmyTargetFields']) {
    assert.match(read(`${COMPONENTS}/procurement/${name}.jsx`), /co-(fields|actions)/, name);
  }
  assert.match(read(`${COMPONENTS}/MarketWeaponModal.jsx`), /co-actions/);
  const css = read('frontend/src/styles/simulation-procurement-forms.css');
  assert.equal(/procurement-form-(grid|actions)/.test(css), false);
  assert.match(css, /procurement-terms-grid[\s\S]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /procurement-army-target[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.equal(/grid-template-columns:[^;]*auto-fit/.test(css), false);
});

test('CSS trzista je ravan, bez pilula i stare palete', () => {
  const files = [
    'market-offer-cards', 'simulation-market', 'simulation-tenders', 'simulation-army-purchase',
    'simulation-contract-allocation', 'market-weapon-art', 'simulation-procurement-contracts', 'simulation-procurement-forms'
  ];
  const global = read('frontend/src/styles/global.css');
  for (const name of files) {
    const css = read(`frontend/src/styles/${name}.css`);
    assert.equal(/999px/.test(css), false, `${name} ima pilulu`);
    assert.equal(/var\(--ui-(forest|moss|blush)\)/.test(css), false, `${name} koristi staru paletu`);
    assert.equal(/panel-card/.test(css), false, `${name} zavisi od panel-card`);
    for (const match of css.matchAll(/border-radius:\s*([^;]+);/g)) {
      assert.match(match[1].trim(), /^(0|50%)$/, `${name} border-radius ${match[1]}`);
    }
    assert.ok(css.split('\n').length <= 200, `${name} je duzi od 200 linija`);
    assert.equal(global.split(`./${name}.css'`).length - 1, 1, `${name} nije tacno jednom u global.css`);
  }
});
