import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearEducationFilters, describeActiveFilters, educationCountLabel, toggleSort, universityCityPath, withSort
} from '../../../frontend/src/utils/educationDirectoryUi.js';
import { filterEngineers, readEngineerFilters, engineerSortDirection } from '../../../frontend/src/utils/engineerFilters.js';
import { ENGINEER_TABLE_COLUMNS, resolveTableSort, sortKeyOfColumn } from '../../../frontend/src/utils/educationTablesUi.js';
import { filterUniversities, readUniversityFilters, universitySortDirection } from '../../../frontend/src/utils/universityWorldFilters.js';
import { resolveDirectoryReturnPath } from '../../../frontend/src/utils/cityReturnPath.js';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const fromFrontend = (rel) => fileURLToPath(new URL(`../../../frontend/src/${rel}`, import.meta.url));

// Issue #488: Atlas imenik univerziteta i inženjera (REQ-SW-1070 do REQ-SW-1074).

const universities = [
  { id: 1, name: 'Beogradski', cityName: 'Beograd', stateName: 'Srbija', stateId: 1, profile: 'general', level: 2, progressPercent: 10, expectedGraduates: 0.5, activeGraduates: 3, upkeep: 100 },
  { id: 2, name: 'Zagrebački', cityName: 'Zagreb', stateName: 'Hrvatska', stateId: 2, profile: 'productivity', level: 3, progressPercent: 0, expectedGraduates: 1, activeGraduates: 1, upkeep: 300 },
  { id: 3, name: 'Čačanski', cityName: 'Čačak', stateName: 'Srbija', stateId: 1, profile: 'general', level: 1, progressPercent: 50, expectedGraduates: 0.2, activeGraduates: 0, upkeep: 50 }
];

test('pretraga, filteri i smjer sortiranja univerziteta čitaju se iz adrese', () => {
  const filters = readUniversityFilters(new URLSearchParams('q=%C4%8D&sort=name&dir=desc&profile=general'));
  assert.deepEqual([filters.query, filters.sort, filters.direction, filters.profile], ['č', 'name', 'desc', 'general']);
  assert.deepEqual(filterUniversities(universities, { ...filters, query: '' }).map((row) => row.id), [3, 1]);
  assert.deepEqual(filterUniversities(universities, { ...filters }).map((row) => row.id), [3]);
  assert.equal(readUniversityFilters(new URLSearchParams('sort=nepoznato&dir=x')).direction, 'desc');
});

test('klik na zaglavlje mijenja smjer, nova kolona kreće od svog smjera, a filteri ostaju', () => {
  const base = new URLSearchParams('q=grad&state=1&view=cards');
  const options = { currentSort: 'level', currentDirection: 'desc', defaultSort: 'level', defaultDirectionOf: universitySortDirection };
  const toggled = toggleSort(base, { ...options, sortKey: 'level' });
  assert.equal(toggled.get('dir'), 'asc');
  assert.equal(toggled.has('sort'), false);
  const byName = toggleSort(toggled, { ...options, sortKey: 'name', currentDirection: 'asc' });
  assert.equal(byName.get('sort'), 'name');
  assert.equal(byName.has('dir'), false);
  assert.equal(byName.get('q'), 'grad');
  assert.equal(byName.get('view'), 'cards');
  assert.equal(withSort(toggled, 'level', 'level').toString(), 'q=grad&state=1&view=cards');
});

test('poništavanje vraća sve stavke, a prikaz i sortiranje ostaju', () => {
  const params = new URLSearchParams('q=Ana&skill=productivity&perk=x&status=employed&state=2&sort=name&view=cards&engineer=7');
  assert.equal(clearEducationFilters(params, 'engineers').toString(), 'sort=name&view=cards&engineer=7');
  assert.deepEqual(describeActiveFilters([{ key: 'q', value: '  ' }, { key: 'state', value: 'Srbija' }]).map((entry) => entry.key), ['state']);
  assert.equal(educationCountLabel(3, 3, ['univerzitet', 'univerziteta']), '3 univerziteta');
  assert.equal(educationCountLabel(1, 21, ['inženjer', 'inženjera']), '1 od 21 inženjer');
  assert.equal(educationCountLabel(1, 1, ['inženjer', 'inženjera']), '1 inženjer');
});

test('inženjeri: sortiranje bez kolone ne označava zaglavlje, kolone imaju ključ iz adrese', () => {
  assert.equal(resolveTableSort(ENGINEER_TABLE_COLUMNS, 'perk', 'desc'), null);
  assert.deepEqual(resolveTableSort(ENGINEER_TABLE_COLUMNS, 'remaining', 'asc'), { key: 'remainingTurns', direction: 'asc' });
  assert.equal(sortKeyOfColumn(ENGINEER_TABLE_COLUMNS, 'workStateName'), 'state');
  assert.equal(engineerSortDirection('remaining'), 'asc');
  const engineers = [
    { id: 1, fullName: 'Ana', workStateName: 'Srbija', remainingTurns: 9, level: 1, progressPercent: 0 },
    { id: 2, fullName: 'Ivo', workStateName: 'Hrvatska', remainingTurns: 3, level: 2, progressPercent: 0 }
  ];
  const filters = readEngineerFilters(new URLSearchParams('sort=state&dir=desc&q=a'));
  assert.deepEqual(filterEngineers(engineers, filters).map((row) => row.id), [1]);
  assert.deepEqual(filterEngineers(engineers, { ...filters, query: '' }).map((row) => row.id), [1, 2]);
});

test('univerzitet iz imenika otvara grad sa povratkom na iste filtere', () => {
  const from = '/simulations/4/universities?q=grad&sort=name';
  const href = universityCityPath(4, { id: 9, cityId: 12 }, from);
  assert.equal(href, `/simulations/4/cities/12?tab=universities&university=9&from=${encodeURIComponent(from)}`);
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(resolveDirectoryReturnPath(params, 4, 'universities'), from);
  assert.equal(resolveDirectoryReturnPath(new URLSearchParams('from=https://primjer.rs'), 4, 'universities'), null);
});

test('tabela univerziteta prikazuje jedinice i aktivno sortiranje iz adrese', () => {
  const Table = loadFrontendModule(fromFrontend('components/education/UniversitiesWorldTable.jsx')).default;
  const html = renderInRouter(React.createElement(Table, {
    simulationId: 4, universities, sort: 'upkeep', direction: 'desc', returnTo: '/simulations/4/universities?sort=upkeep', onSortChange: () => {}
  }));
  assert.match(html, /Održavanje \(€ po potezu\)/);
  assert.match(html, /Diplomci po potezu/);
  assert.match(html, /aria-sort="descending"[^>]*><button[^>]*>Održavanje/);
  assert.match(html, /from=%2Fsimulations%2F4%2Funiversities%3Fsort%3Dupkeep/);
});

test('stanje filtera najavljuje broj i nudi povratak samo kad je filter aktivan', () => {
  const Status = loadFrontendModule(fromFrontend('components/education/EducationFilterStatus.jsx')).default;
  const active = renderInRouter(React.createElement(Status, {
    countLabel: '1 od 3 univerziteta', activeFilters: [{ key: 'state', label: 'Država', value: 'Srbija' }], onClear: () => {}
  }));
  assert.match(active, /role="status">1 od 3 univerziteta/);
  assert.match(active, /Država: Srbija/);
  assert.match(active, /Poništi filtere/);
  const idle = renderInRouter(React.createElement(Status, { countLabel: '3 univerziteta', activeFilters: [], onClear: () => {} }));
  assert.match(idle, /Bez filtera/);
  assert.doesNotMatch(idle, /Poništi filtere/);
});

test('kartica univerziteta u gradu vraća na filtrirani imenik samo za adresu iste partije', () => {
  const Tab = loadFrontendModule(fromFrontend('components/city/CityScienceTab.jsx')).default;
  const props = { simulationId: 1, universities: [], costs: { canBuild: false }, fund: { label: 'Budžet: Obrazovanje', amount: 0, href: null }, onSelect() {}, onBuild() {}, onInvest() {}, onUpdate() {} };
  // Povratak sa filterima je jednom, u drugoj traci (REQ-SW-1581); kartica tada ne nudi i vezu na sve univerzitete.
  const Header = loadFrontendModule(fromFrontend('components/CityHeader.jsx')).default;
  const path = '/simulations/1/cities/3?tab=universities&from=%2Fsimulations%2F1%2Funiversities%3Fq%3Dx';
  const head = renderInRouter(React.createElement(Header, { simulationId: '1', city: { id: 3, name: 'Niš', stateId: 1, stateName: 'Srbija', factories: [] }, budget: null }), path);
  assert.match(head, /href="\/simulations\/1\/universities\?q=x"[^>]*>Nazad na univerzitete/);
  assert.doesNotMatch(renderInRouter(React.createElement(Tab, props), path), /Svi univerziteti|Nazad na univerzitete/);
  const plain = renderInRouter(React.createElement(Tab, props), '/simulations/1/cities/3?tab=universities&from=%2Fsimulations%2F2%2Funiversities');
  assert.doesNotMatch(plain, /Nazad na univerzitete/);
  assert.match(plain, /Svi univerziteti/);
});
