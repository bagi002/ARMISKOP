import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { geographyKm2, normalizeFixedGeography } from '../../../shared/map/index.js';

// Izmišljeni, ručno nacrtani kontinent oko Srebrnog mora (REQ-SW-628): Zlatno Carstvo (konfederacija četiri kraljevine)
// i sest nezavisnih drzava; scenario sa vojskama, odnosima, sporazumima i pravilima kraljevina.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-srebrno-more-')), 'srebrno-more.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate, listMapCatalog } = await import('../../src/services/maps/mapCatalogService.js');
const { listTemplateTerritories } = await import('../../src/services/maps/mapTemplateFormat.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { findMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
await initializeDatabase();

const { template } = getMapTemplate('srebrno-more');

test('Srebrno more je u katalogu: 7 drzava, 10 teritorija, gotova geografija, scenario i preporuka do 8 igraca', () => {
  const summary = listMapCatalog().find((entry) => entry.id === 'srebrno-more');
  assert.equal(summary.name, 'Srebrno more: Carstvo i kraljevine');
  assert.equal(summary.stateCount, 7);
  assert.equal(summary.territoryCount, 10);
  assert.equal(summary.fixedGeography, true);
  assert.equal(summary.hasScenario, true);
  assert.deepEqual(summary.recommendedPlayers, { min: 1, max: 8 });
  const empire = template.states[0];
  assert.equal(empire.type, 'confederation');
  assert.deepEqual(empire.memberStates.map((member) => member.name),
    ['Kraljevina Zlatograd', 'Kraljevina Primorje', 'Kraljevina Podgorje', 'Kraljevina Dubrava']);
});

test('geografija: svaka teritorija je jedan komad razumne velicine, gradovi na svojoj teritoriji, rijeke i jezera postoje', () => {
  const geography = normalizeFixedGeography(template.geography);
  const km2 = geographyKm2(geography);
  const owner = new Map(geography.landCells.map((cell, index) => [cell, geography.holders[index]]));
  for (const territory of listTemplateTerritories(template)) {
    assert.equal(km2.get(territory.key), territory.territoryKm2, territory.name);
    assert.ok(territory.territoryKm2 >= 35000 && territory.territoryKm2 <= 90000, `${territory.name}: ${territory.territoryKm2}`);
    assert.ok(territory.cities.length >= 4, territory.name);
    territory.cityCells.forEach((cell) => assert.equal(owner.get(cell), territory.key, territory.name));
  }
  assert.ok(template.decor.edits.rivers.added.length >= 8);
  assert.equal(template.decor.edits.lakes.added.length, 4);
});

test('nova igra na Srebrnom moru: vojske scenarija, odnosi, sporazumi i pravila kraljevina', async () => {
  const simulation = await createSimulationFromTemplate({ mapTemplateId: 'srebrno-more', mode: 'single_player', players: [{ name: 'Car' }], stateControl: { s0: 0 } });
  const simulationId = Number(simulation.id);
  const ids = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const armies = await all('SELECT name, state_id FROM simulation_armies WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  const armyNames = armies.map((army) => army.name);
  for (const name of ['Carska legija', 'Zlatna legija', 'Kraljevska garda Zlatograda', 'Sjeverna družina', 'Stepska horda', 'Pustinjski jahači']) {
    assert.ok(armyNames.includes(name), name);
  }
  assert.equal(Number(armies.find((army) => army.name === 'Carska legija').state_id), ids.get('Zlatno Carstvo'));
  const treaties = await all('SELECT kind FROM simulation_treaties WHERE simulation_id = ? ORDER BY kind;', [simulationId]);
  assert.deepEqual(treaties.map((row) => row.kind), ['alliance', 'non_aggression', 'trade']);
  const [relation] = await all('SELECT value FROM simulation_relations WHERE simulation_id = ? AND ((state_a_id = ? AND state_b_id = ?) OR (state_a_id = ? AND state_b_id = ?));',
    [simulationId, ids.get('Zlatno Carstvo'), ids.get('Sultanat Pješčara'), ids.get('Sultanat Pješčara'), ids.get('Zlatno Carstvo')]);
  assert.equal(Number(relation.value), -55);
  const rules = await findMemberRules(simulationId, ids.get('Kraljevina Zlatograd'));
  assert.equal(rules.confederationName, 'Zlatno Carstvo');
  assert.equal(rules.armyLimit, 5000);
  assert.equal(rules.unAllowed, false);
});
