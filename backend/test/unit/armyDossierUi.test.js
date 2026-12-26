import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArmyHeaderTiles, toArmyTabs } from '../../../frontend/src/utils/armyDossierUi.js';
import { ARMY_TABLE_COLUMNS, summarizeArmies } from '../../../frontend/src/utils/simulationArmiesUi.js';
import { sortRows } from '../../../frontend/src/utils/uiKit.js';

// Vojska kao dosije (REQ-SW-588).

test('zaglavlje vojske: budzet (crveno u minusu) ili troskovi po potezu, sastav, ljudstvo i moc', () => {
  const withBudget = Object.fromEntries(buildArmyHeaderTiles({ budget: { balance: -500, spendable: 0 }, personnel: 1200, points: 340 }, { holdingCount: 2, unitCount: 5 })
    .map((tile) => [tile.key, tile]));
  assert.equal(withBudget.money.label, 'Budžet vojske');
  assert.equal(withBudget.money.tone, 'red');
  assert.equal(withBudget.money.trend, 'down');
  assert.equal(withBudget.structure.value, '5 jedinica');
  assert.equal(withBudget.structure.hint, '2 grupa');
  assert.match(withBudget.points.value, /BP$/);
  const noBudget = buildArmyHeaderTiles({ budget: null, groups: [], weaponStacks: [] });
  assert.equal(noBudget[0].label, 'Troškovi / potez');
  assert.match(noBudget[0].value, /EUR$/);
});

test('pod-kartice vojske: badge i upozorenje', () => {
  const tabs = toArmyTabs([{ key: 'overview', label: 'Pregled' }, { key: 'procurement', label: 'Nabavke' }], { procurement: { text: '2', alert: 'Ugovor ceka raspored' } });
  assert.deepEqual(tabs, [
    { key: 'overview', label: 'Pregled', badge: null, alert: null },
    { key: 'procurement', label: 'Nabavke', badge: '2', alert: 'Ugovor ceka raspored' }
  ]);
});

test('lista vojski: sve kolone se sortiraju, sazetak sabira poene i vojnike', () => {
  assert.ok(ARMY_TABLE_COLUMNS.every((column) => column.sortable));
  const armies = [
    { id: 1, name: 'B', stateName: 'Zeta', points: 10, activeSoldiers: 100, formationSoldiers: 5 },
    { id: 2, name: 'A', stateName: 'Alfa', points: 30, activeSoldiers: 50, formationSoldiers: 0 }
  ];
  assert.deepEqual(sortRows(armies, ARMY_TABLE_COLUMNS, { key: 'stateName', direction: 'asc' }).map((army) => army.id), [2, 1]);
  assert.deepEqual(sortRows(armies, ARMY_TABLE_COLUMNS, { key: 'points', direction: 'desc' }).map((army) => army.id), [2, 1]);
  assert.deepEqual(summarizeArmies(armies), { count: 2, points: 40, soldiers: 150, reserve: 5 });
  assert.deepEqual(summarizeArmies(null), { count: 0, points: 0, soldiers: 0, reserve: 0 });
});
