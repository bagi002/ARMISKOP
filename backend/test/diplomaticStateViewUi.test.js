import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

// REQ-SW-615: wiring — tudja drzava nije AccessDenied; lista i ulaz vode na diplomatski pregled.

test('OwnedEntityRoute ne blokira tudju drzavu; StateEntry grana na DiplomaticStateView', () => {
  const route = read('frontend/src/components/multiplayer/OwnedEntityRoute.jsx');
  assert.ok(!route.includes("kind === 'state' && !multiplayer.ownsState"));
  assert.match(route, /REQ-SW-615/);

  const page = read('frontend/src/pages/SimulationStatePage.jsx');
  assert.match(page, /DiplomaticStateView/);
  assert.match(page, /isForeignDiplomaticView/);
  assert.match(page, /SimulationStateEntry/);

  const list = read('frontend/src/components/SimulationStatesView.jsx');
  assert.match(list, /withReturnPath\(statePath\(simulationId, state\.id\), pathname \+ search\)/);
  assert.match(list, /navigate\(detailPath\(state\)\)/);
  assert.ok(!list.includes('ownsState(state.id) ? navigate'));
});

test('DiplomaticStateView koristi UI kit i javne izvore (bez economy)', () => {
  const view = read('frontend/src/components/state/DiplomaticStateView.jsx');
  assert.match(view, /SectionHeader/);
  assert.match(view, /StatTile/);
  assert.match(view, /fetchDiplomacy/);
  assert.match(view, /fetchSimulationById/);
  assert.ok(!view.includes('fetchSimulationStateEconomy'));
  assert.ok(!view.includes('panel-grid'));
});
