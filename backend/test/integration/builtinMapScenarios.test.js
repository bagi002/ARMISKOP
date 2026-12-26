import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_EQUAL_STARTING_INFRASTRUCTURE,
  normalizeMapScenario,
  scenarioDefinesArmies
} from '../../../shared/game/mapScenario.js';

// Scenariji ugradjenih mapa (REQ-SW-608): bez vojski/fabrika/univerziteta, jednaka infrastruktura, samo planirana imena.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-builtin-scenario-')), 'maps.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate, listMapCatalog } = await import('../../src/services/maps/mapCatalogService.js');
const { listTemplateStateNames, validateMapTemplate } = await import('../../src/services/maps/mapTemplateFormat.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
test.after(() => server.close());

const BUILTIN_EMPTY_START = ['balkan-1950', 'srednja-evropa', 'zapadna-evropa', 'skandinavija'];
const BUILTIN_WITH_SCENARIO = [...BUILTIN_EMPTY_START, 'balkan-1997'];

test('ugradjene evropske mape imaju scenario: sve drzave bez vojske, planirana imena, jednaka infrastruktura', () => {
  for (const id of BUILTIN_EMPTY_START) {
    const { template } = getMapTemplate(id);
    validateMapTemplate(template);
    const names = listTemplateStateNames(template);
    const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
    const { scenario, error } = normalizeMapScenario(template.scenario, names, { memberNames });
    assert.equal(error, undefined, id);
    assert.equal(scenario.startingInfrastructure, DEFAULT_EQUAL_STARTING_INFRASTRUCTURE, id);
    assert.ok(Object.keys(scenario.armyNames).length > 0, id);
    for (const name of names) {
      assert.equal(scenarioDefinesArmies(scenario, name), true, `${id}: ${name}`);
      assert.deepEqual(scenario.armies[name], [], `${id}: ${name} bez vojske`);
    }
    const catalog = listMapCatalog().find((entry) => entry.id === id);
    assert.equal(catalog.hasScenario, true, id);
  }
});

test('Balkan 1997 scenario: specijalne policije entiteta do 500, ostale drzave bez vojske', () => {
  const { template } = getMapTemplate('balkan-1997');
  validateMapTemplate(template);
  const names = listTemplateStateNames(template);
  const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const { scenario, error } = normalizeMapScenario(template.scenario, names, { memberNames });
  assert.equal(error, undefined);
  assert.equal(scenario.startingInfrastructure, DEFAULT_EQUAL_STARTING_INFRASTRUCTURE);
  for (const name of ['Republika Srpska', 'Federacija BiH']) {
    assert.equal(scenario.armies[name].length, 1, name);
    assert.equal(scenario.armies[name][0].personnel, 500, name);
    assert.equal(scenario.confederationRules[name].armyLimit, 500, name);
  }
  for (const name of names.filter((entry) => !['Republika Srpska', 'Federacija BiH'].includes(entry))) {
    assert.deepEqual(scenario.armies[name], [], `${name} bez vojske`);
  }
});

test('nova igra iz ugradjene mape: 0 vojski (osim BiH entiteta 1997), 0 fabrika, 0 univerziteta, jednaka infrastruktura', async () => {
  for (const id of BUILTIN_WITH_SCENARIO) {
    const simulation = await createSimulationFromTemplate({
      mapTemplateId: id,
      mode: 'single_player',
      players: [{ name: 'Igrac' }],
      stateControl: { s0: 0 }
    });
    const simulationId = Number(simulation.id);
    const [armies] = await all('SELECT COUNT(*) AS total FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
    const [factories] = await all('SELECT COUNT(*) AS total FROM simulation_factories WHERE simulation_id = ?;', [simulationId]);
    const [universities] = await all('SELECT COUNT(*) AS total FROM simulation_universities WHERE simulation_id = ?;', [simulationId]);
    const cities = await all('SELECT infrastructure FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
    const expectedArmies = id === 'balkan-1997' ? 2 : 0;
    assert.equal(Number(armies.total), expectedArmies, id);
    if (id === 'balkan-1997') {
      const units = await all(
        `SELECT g.personnel, g.unit_type FROM simulation_army_groups g
         JOIN simulation_armies a ON a.id = g.army_id
         WHERE a.simulation_id = ? AND g.is_default = 0 AND g.group_type = 'unit';`,
        [simulationId]
      );
      assert.equal(units.length, 2);
      assert.ok(units.every((row) => Number(row.personnel) === 500 && row.unit_type === 'special'));
    }
    assert.equal(Number(factories.total), 0, id);
    assert.equal(Number(universities.total), 0, id);
    assert.ok(cities.length > 0, id);
    assert.ok(cities.every((city) => Number(city.infrastructure) === DEFAULT_EQUAL_STARTING_INFRASTRUCTURE), id);
  }
});

test('Balkanika upisuje savezni doprinos 100%, univerzitete pod KF, UN 1945 i početne odnose 1945 bez novih sporazuma', async () => {
  const { id, states } = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Igrac' }],
    stateControl: { s0: 0 }
  });
  const byName = new Map(states.map((state) => [state.name, state.id]));
  const federation = byName.get('FNR Jugoslavija');
  const members = await all(
    'SELECT contribution_percent, university_control FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [id, federation]
  );
  // Issue #327 / #618: start 1945 - republike daju sav budzet KF, a KF upravlja njihovim univerzitetima.
  assert.deepEqual(members.map((member) => member.contribution_percent), Array(6).fill(100));
  assert.deepEqual(members.map((member) => member.university_control), Array(6).fill('federal'));
  const [simulation] = await all('SELECT start_year, map_name FROM simulations WHERE id = ?;', [id]);
  assert.deepEqual({ ...simulation }, { start_year: 1945, map_name: 'Balkanika' });
  // Osnivacice UN (1945) su FNRJ i Grcka; Albanija, Bugarska, Madjarska i Rumunija ulaze tek 1955.
  const unRows = await all('SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ?;', [id]);
  const unNames = new Set(unRows.map((row) => states.find((state) => state.id === row.state_id)?.name));
  assert.ok(unNames.has('FNR Jugoslavija') && unNames.has('Kraljevina Grčka'));
  for (const name of ['NR Albanija', 'NR Bugarska', 'NR Rumunija', 'Mađarska']) assert.equal(unNames.has(name), false, name);
  const relations = await all(
    'SELECT state_a_id, state_b_id, value FROM simulation_relations WHERE simulation_id = ? AND (state_a_id = ? OR state_b_id = ?);',
    [id, federation, federation]
  );
  const byPartner = new Map(relations.map((row) => [
    row.state_a_id === federation ? row.state_b_id : row.state_a_id, row.value
  ]));
  assert.deepEqual(
    ['Kraljevina Grčka', 'NR Albanija', 'NR Bugarska', 'NR Rumunija', 'Mađarska'].map((name) => byPartner.get(byName.get(name))),
    // Issue #618: odnosi 1945 (prije razlaza sa Informbiroom, gradjanski rat u Grckoj).
    [-20, 45, 25, 15, -20]
  );
  const treaties = await all('SELECT id FROM simulation_treaties WHERE simulation_id = ?;', [id]);
  assert.deepEqual(treaties, []);
});

test('Balkan 1950: popisne težine raspoređuju istu populaciju i dodaju Nevesinje, Konjic i Prijepolje', async () => {
  const { template } = getMapTemplate('balkan-1950');
  const federation = template.states.find(({ type }) => type === 'confederation');
  const bosnia = federation.memberStates.find(({ name }) => name === 'NR Bosna i Hercegovina');
  const serbia = federation.memberStates.find(({ name }) => name === 'NR Srbija');
  const owners = new Map(template.geography.landCells.map((cell, index) => [cell, template.geography.holders[index]]));
  const bosniaHolder = `s0m${federation.memberStates.indexOf(bosnia)}`;
  const serbiaHolder = `s0m${federation.memberStates.indexOf(serbia)}`;

  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Igrac' }],
    stateControl: { s0: 0 }
  });
  const cities = await all('SELECT state_id, name, map_cell, population FROM simulation_cities WHERE simulation_id = ?;', [simulation.id]);
  assert.equal(cities.length, 240);
  for (const member of federation.memberStates) {
    const state = simulation.states.find(({ name }) => name === member.name);
    const total = cities.filter(({ state_id }) => state_id === state.id).reduce((sum, city) => sum + city.population, 0);
    assert.equal(total, member.territoryKm2 * 3, member.name);
  }
  const bosniaState = simulation.states.find(({ name }) => name === bosnia.name);
  for (const [name, weight, population] of [['Nevesinje', 20287, 2258], ['Konjic', 38333, 4266]]) {
    const city = cities.find((entry) => entry.name === name);
    assert.equal(template.scenario.cities[name].population, weight, name);
    assert.equal(city.state_id, bosniaState.id, name);
    assert.equal(owners.get(city.map_cell), bosniaHolder, name);
    assert.equal(city.population, population, name);
  }
  const serbiaState = simulation.states.find(({ name }) => name === serbia.name);
  for (const [name, weight, population] of [
    ['Prijepolje', 38925, 3245], ['Kruševac', 62241, 5189], ['Loznica', 67531, 5630]
  ]) {
    const city = cities.find((entry) => entry.name === name);
    assert.equal(template.scenario.cities[name].population, weight, name);
    assert.equal(city.state_id, serbiaState.id, name);
    assert.equal(owners.get(city.map_cell), serbiaHolder, name);
    assert.equal(city.population, population, name);
  }
  assert.equal(cities.some(({ name }) => name === 'Priboj' || name === 'Sjenica' || name === 'Tutin'), false);
  assert.equal(cities.find(({ name }) => name === 'Banja Luka').population, 8447);
});
