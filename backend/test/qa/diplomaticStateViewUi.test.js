import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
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
});

test('DiplomaticStateView koristi UI kit i javne izvore (bez economy)', () => {
  const view = read('frontend/src/components/state/DiplomaticStateView.jsx');
  assert.match(view, /SectionHeader/);
  assert.match(view, /StatTile/);
  assert.match(view, /screenRecords\.foreignState/);
  assert.ok(!view.includes('stateEconomy'));
  const loader = /const loadForeignState = [\s\S]*?\]\);/.exec(read('frontend/src/utils/screenRecords.js'))[0];
  assert.match(loader, /fetchDiplomacy\(simulationId, \{ publicOnly: true \}\)/);
  assert.match(loader, /fetchSimulationById/);
  assert.ok(!loader.includes('fetchSimulationStateEconomy'));
  assert.ok(!view.includes('panel-grid'));
});
