import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const CITY_DIR = 'frontend/src/components/city';
const COMPONENTS = 'frontend/src/components';
const SCOPE = [
  ...readdirSync(join(root, CITY_DIR)).filter((name) => name.endsWith('.jsx')).map((name) => `${CITY_DIR}/${name}`),
  ...['CityHeader', 'CityPopulationCard', 'CityInfrastructurePanel', 'CityFactoryBuildRow', 'CityFactoriesSummary', 'FactoryXpMeter', 'education/UniversityCard']
    .map((name) => `${COMPONENTS}/${name}.jsx`),
  'frontend/src/pages/SimulationCityPage.jsx'
];
const CITY_CSS = ['simulation-city.css', 'simulation-city-page.css', 'simulation-city-workspace.css', 'simulation-city-factories-row.css', 'simulation-city-rules.css'];

// Task 44 / REQ-SW-635: stranica grada na UI kitu.

test('scope 44 obuhvata komponente grada', () => {
  assert.ok(SCOPE.length >= 14);
});

test('komponente grada nemaju stare klase, rucne tabele ni inline trake', () => {
  const banned = /\b(panel-card|muted-text|form-message|simulation-form|form-actions|form-grid|empty-state|dash-subhead)\b/;
  for (const rel of SCOPE) {
    const source = read(rel);
    assert.equal(banned.test(source), false, `${rel} ima zabranjenu klasu`);
    assert.equal(/<table\b/.test(source), false, `${rel} ima rucnu tabelu`);
    assert.equal(/SelectableTable/.test(source), false, `${rel} koristi SelectableTable`);
    assert.equal(/style=\{\{[^}]*(width|height|left)/.test(source), false, `${rel} ima inline traku`);
  }
});

test('SelectableTable i njegov CSS su obrisani', () => {
  assert.equal(existsSync(join(root, `${CITY_DIR}/SelectableTable.jsx`)), false);
  assert.equal(existsSync(join(root, 'frontend/src/styles/simulation-selectable-table.css')), false);
  assert.equal(/selectable-table/.test(read('frontend/src/styles/global.css')), false);
});

test('SimulationCityPage ima GameTabs sa karticama Pregled, Privreda, Nauka i Stanovništvo', () => {
  const page = read('frontend/src/pages/SimulationCityPage.jsx');
  assert.match(page, /GameTabs/);
  assert.match(page, /buildCityTabs/);
  const tabs = read('frontend/src/utils/cityTabsUi.js');
  for (const key of ['overview', 'economy', 'science', 'population']) assert.match(tabs, new RegExp(`key: '${key}'`));
  assert.match(page, /CityPopulationTab/);
});

test('pregled vodi na karticu Stanovništvo umjesto da ugradjuje infrastrukturu', () => {
  const overview = read(`${CITY_DIR}/CityOverviewTab.jsx`);
  assert.equal(/CityInfrastructurePanel/.test(overview), false);
  assert.match(overview, /onOpenTab\('population'\)/);
  assert.match(read(`${CITY_DIR}/CityPopulationTab.jsx`), /CityInfrastructurePanel/);
});

test('liste su DataTable sa izborom reda', () => {
  for (const name of ['CityFactoryList', 'CityUniversityList']) {
    const source = read(`${CITY_DIR}/${name}.jsx`);
    assert.match(source, /DataTable/, name);
    assert.match(source, /selectedKey=/, name);
    assert.match(source, /onSelect=/, name);
  }
});

test('trake zaposlenosti i XP-a su SVG (SegmentFillBar / FillBar)', () => {
  assert.match(read(`${COMPONENTS}/CityPopulationCard.jsx`), /SegmentFillBar/);
  assert.match(read(`${COMPONENTS}/FactoryXpMeter.jsx`), /FillBar/);
  assert.match(read(`${CITY_DIR}/CityFactoryList.jsx`), /FillBar/);
});

test('fabrika i univerzitet imaju isti oblik detalja sa jednim ulaganjem', () => {
  assert.match(read(`${CITY_DIR}/CityAssetDetail.jsx`), /GamePanel/);
  assert.match(read(`${CITY_DIR}/CityAssetDetail.jsx`), />Ulaganje</);
  for (const rel of [`${CITY_DIR}/CityFactoryDetail.jsx`, `${COMPONENTS}/education/UniversityCard.jsx`]) {
    assert.match(read(rel), /<CityAssetDetail/, rel);
  }
  assert.match(read(`${CITY_DIR}/CityFactoryDetail.jsx`), /<FactoryInvestSlider/);
  assert.match(read(`${COMPONENTS}/CityInfrastructurePanel.jsx`), /title="Odluke"/);
  assert.match(read(`${COMPONENTS}/CityFactoryBuildRow.jsx`), /formatEur\(buildCost\)/);
});

test('prazna stanja lista koriste DataTable EmptyState', () => {
  assert.match(read(`${CITY_DIR}/CityFactoryList.jsx`), /emptyTitle=/);
  assert.match(read(`${CITY_DIR}/CityUniversityList.jsx`), /emptyTitle=/);
});

test('CSS grada je ravan, do 200 linija i bez --ui-forest', () => {
  for (const name of CITY_CSS) {
    const css = read(`frontend/src/styles/${name}`);
    assert.equal(/999px/.test(css), false, `${name} ima pilulu`);
    assert.equal(/--ui-forest/.test(css), false, `${name} koristi --ui-forest`);
    assert.equal(/panel-card|form-message/.test(css), false, `${name} ima staru klasu`);
    assert.ok(css.trimEnd().split('\n').length <= 200, `${name} je veci od 200 linija`);
  }
  assert.match(read('frontend/src/styles/global.css'), /simulation-city-rules\.css/);
});
