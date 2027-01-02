import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStateSections, groupStateSections, resolveActiveSection, resolveAdjacentSection, resolveSectionShortcut
} from '../../../frontend/src/utils/stateSectionsUi.js';
import { BUDGET_LABEL, SETTLEMENT_LABEL, buildCommandTiles, findStateSeries, resolveMetricTrend } from '../../../frontend/src/utils/stateCommandHeaderUi.js';

// Okvir "Moje drzave": sekcije, precice i zaglavlje sa novcem i trendom (REQ-SW-621).
const STATE = { canManage: true, isExile: false, occupiedCityCount: 1, decliningFactoryCount: 0, budget: 1000, territoryKm2: 5000, cityCount: 3, capital: { name: 'Beograd' } };
const RECORD = { canUseGmTools: true, state: STATE, cities: [{}, {}, {}], factories: [{}], armies: [{}, {}], education: { gdp: { isRisk: true } } };

test('sekcije: grupe, bedzevi, upozorenja i precice redom', () => {
  const sections = buildStateSections({ ...RECORD, openCount: 2, settlementAfter: -5 });
  assert.deepEqual(sections.map((section) => section.key), ['overview', 'economy', 'government', 'people', 'science', 'cities', 'factories', 'manage', 'armies', 'relations']);
  const byKey = Object.fromEntries(sections.map((section) => [section.key, section]));
  assert.equal(byKey.overview.badge, 2);
  assert.match(byKey.economy.alert, /minusu/);
  assert.match(byKey.people.alert, /odliva/);
  assert.equal(byKey.cities.badge, 3);
  assert.match(byKey.cities.alert, /okupiranih/);
  assert.equal(byKey.armies.badge, 2);
  assert.equal(byKey.armies.label, 'Ministarstvo odbrane');
  assert.equal(byKey.armies.shortLabel, 'MO');
  // Alt+cifra ide do 9; sa GM sekcijom Upravljanje posljednja (Odnosi) ostaje bez prečice.
  assert.deepEqual(sections.map((section) => section.shortcut), ['1', '2', '3', '4', '5', '6', '7', '8', '9', null]);
  assert.deepEqual(groupStateSections(sections).map((group) => [group.label, group.items.length]),
    [['Komanda', 1], ['Država', 4], ['Teritorija', 3], ['Sila', 2]]);
});

test('UN nema vladu ni odnose; egzil dobija Ustanak; bez gradova nema Upravljanja', () => {
  const un = buildStateSections({ ...RECORD, state: { ...STATE, isUnEntity: true } }).map((section) => section.key);
  assert.equal(un.includes('government') || un.includes('relations'), false);
  const exile = buildStateSections({ ...RECORD, state: { ...STATE, isExile: true }, cities: [] }).map((section) => section.key);
  assert.deepEqual(exile.slice(0, 2), ['overview', 'uprising']);
  assert.equal(exile.includes('manage'), false);
  assert.equal(buildStateSections({ ...RECORD, openCount: 0 })[0].badge, null);
});

test('aktivna sekcija: stari ?tab=education vodi na Narod, nepoznato na Pregled', () => {
  const sections = buildStateSections(RECORD);
  assert.equal(resolveActiveSection('education', sections), 'people');
  assert.equal(resolveActiveSection('economy', sections), 'economy');
  assert.equal(resolveActiveSection('nepostoji', sections), 'overview');
  assert.equal(resolveActiveSection(null, sections), 'overview');
});

test('precice: [ ] kruzno, Alt+broj (i po event.code), cifre bez Alt pripadaju ljusci', () => {
  const sections = buildStateSections(RECORD);
  assert.equal(resolveSectionShortcut({ key: ']' }, sections, 'overview'), 'economy');
  assert.equal(resolveSectionShortcut({ key: '[' }, sections, 'overview'), 'relations');
  assert.equal(resolveAdjacentSection(sections, 'relations', 1), 'overview');
  assert.equal(resolveSectionShortcut({ key: '2', altKey: true }, sections, 'overview'), 'economy');
  assert.equal(resolveSectionShortcut({ key: '™', code: 'Digit3', altKey: true }, sections, 'overview'), 'government');
  assert.equal(resolveSectionShortcut({ key: '2' }, sections, 'overview'), null);
  assert.equal(resolveSectionShortcut({ key: ']', ctrlKey: true }, sections, 'overview'), null);
});

test('zaglavlje: budžet sa trendom, budžet poslije obračuna, teritorija i gradovi (REQ-SW-956)', () => {
  const statistics = { states: [{ id: 7, series: [{ turnNumber: 2, budget: 900, territory: 5100 }, { turnNumber: 1, budget: 800, territory: 5100 }, { turnNumber: 3, budget: 1000, territory: 5000 }] }] };
  const series = findStateSeries(statistics, 7);
  assert.deepEqual(series.map((point) => point.turnNumber), [1, 2, 3]);
  const budgetTrend = resolveMetricTrend(series, 'budget');
  assert.deepEqual([budgetTrend.delta, budgetTrend.direction], [100, 'up']);
  assert.equal(resolveMetricTrend(series.slice(0, 1), 'budget'), null);

  const tiles = buildCommandTiles({ state: STATE, settlement: { budget: 1000, inflow: 300, outflow: 1500, after: -200 }, budgetTrend, territoryTrend: resolveMetricTrend(series, 'territory') });
  const byKey = Object.fromEntries(tiles.map((tile) => [tile.key, tile]));
  assert.match(byKey.budget.hint, /▲/);
  assert.equal(byKey.settlement.tone, 'red');
  assert.equal(byKey.settlement.trend, 'down');
  assert.match(byKey.settlement.hint, /stiže/);
  assert.deepEqual([byKey.budget.label, byKey.settlement.label], [BUDGET_LABEL, SETTLEMENT_LABEL]);
  assert.deepEqual([BUDGET_LABEL, SETTLEMENT_LABEL], ['Budžet', 'Budžet poslije obračuna'], 'iste oznake kao HUD i Središte');
  assert.equal(byKey.territory.tone, 'red');
  assert.match(byKey.territory.hint, /▼/);
  assert.match(byKey.cities.hint, /1 okupiranih/);
  assert.equal(buildCommandTiles({ state: STATE }).find((tile) => tile.key === 'settlement').value, '…');
  const mine = buildCommandTiles({ state: STATE, settlement: { budget: 1000, inflow: 0, outflow: 0, after: 1000 }, showBudget: false });
  assert.deepEqual(mine.map((tile) => tile.key), ['settlement', 'territory', 'cities'], 'HUD već nosi budžet moje države');
});

test('Upravljanje je samo GM; vlasnik zadrzava Gradove i Fabrike i stari manage link je bezbjedan', () => {
  const sections = buildStateSections({ ...RECORD, canUseGmTools: false });
  assert.equal(sections.some((section) => section.key === 'manage'), false);
  assert.ok(sections.some((section) => section.key === 'cities'));
  assert.ok(sections.some((section) => section.key === 'factories'));
  assert.equal(resolveActiveSection('manage', sections), 'overview');
  assert.equal(buildStateSections({ state: STATE, cities: [{}] }).some((section) => section.key === 'manage'), false);
});
