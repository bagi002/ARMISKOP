import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation } from '../helpers/economyTestHarness.js';

const { buildMapLayout, listCellsOfOwner, placeCities, resolveCityCells } = await import('../../../shared/map/index.js');
const ui = await import('../../../frontend/src/utils/simulationCreationCitiesUi.js');

const entries = [{ key: 's0', km2: 40000, name: 'Sever' }, { key: 's1', km2: 9000, name: 'Jug' }];

function buildCreationResult() {
  const layout = buildMapLayout({ seed: 'grad-test', states: entries.map((entry) => ({ ...entry, groupKey: null })), anchors: {} });
  return { cols: layout.continent.cols, rows: layout.continent.rows, cells: layout.continent.landCells, keys: layout.keys };
}

test('polozaji gradova su u drzavi, razliciti i deterministicki', () => {
  const cols = 12;
  const cells = Array.from({ length: 96 }, (_, index) => index);
  const owners = cells.map((cell) => (cell % cols < 6 ? 'a' : 'b'));
  const counts = new Map([['a', 4], ['b', 3]]);
  const first = placeCities({ cols, rows: 8, cells, owners, counts });
  const second = placeCities({ cols, rows: 8, cells, owners, counts });
  assert.deepEqual(first.get('a'), second.get('a'));
  assert.equal(new Set(first.get('a')).size, 4);
  assert.ok(first.get('a').every((cell) => cell % cols < 6));
  assert.ok(first.get('b').every((cell) => cell % cols >= 6));
});

test('pregled gradova pri kreiranju daje ista imena, polozaje i stanovnike kao server', async () => {
  const result = buildCreationResult();
  const markers = ui.buildCreationCityMarkers(ui.buildCreationCityPlans(entries, result, {}), result);
  const simulationId = await createEconomySimulation();
  const stored = await all('SELECT name, map_cell, population FROM simulation_cities WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  assert.deepEqual(
    markers.map((marker) => [marker.name, marker.cell, marker.population]),
    stored.map((row) => [row.name, row.map_cell, row.population])
  );
});

test('rucno pomereni gradovi: pregled i server se slazu, nevazece celije se ignorisu', async () => {
  const result = buildCreationResult();
  const plans = ui.buildCreationCityPlans(entries, result, {});
  const autoMarkers = ui.buildCreationCityMarkers(plans, result);
  const severCells = listCellsOfOwner(result.cells, result.keys, 's0');
  const jugCell = listCellsOfOwner(result.cells, result.keys, 's1')[0];
  const occupied = new Set(autoMarkers.map((marker) => marker.cell));
  const freeSeverCell = severCells.find((cell) => !occupied.has(cell));
  let cityCells = ui.updateCityCellDraft({}, 's0', 0, freeSeverCell);
  cityCells = ui.updateCityCellDraft(cityCells, 's0', 2, jugCell);
  const markers = ui.buildCreationCityMarkers(plans, result, cityCells);
  const capital = markers.find((marker) => marker.ownerKey === 's0' && marker.index === 0);
  assert.equal(capital.cell, freeSeverCell);
  assert.equal(capital.isMoved, true);
  assert.equal(markers.find((marker) => marker.ownerKey === 's0' && marker.index === 2).isMoved, false);

  const simulationId = await createEconomySimulation({}, { cityCells: { ...cityCells, s1: [-3, 'x'] } });
  const stored = await all('SELECT map_cell FROM simulation_cities WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  assert.deepEqual(stored.map((row) => row.map_cell), markers.map((marker) => marker.cell));
  assert.deepEqual(resolveCityCells([5, 6], [6, 6], [5, 6, 7]), [6, 5]);
});
