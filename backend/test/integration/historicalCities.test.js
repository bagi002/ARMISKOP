import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildCityPlan, resolveCityCount } from '../../../shared/economy/index.js';
import { claimedCityIdsHeldBy, holdsClaimedCity, withClaimCaptures } from '../../../shared/military/claimGoalPlanner.js';
import { planArmyGoals } from '../../../shared/military/defenseGoalPlanner.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-cities-')), 'test.sqlite');
const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
await initializeDatabase();

// REQ-SW-710: imenovani gradovi scenarija svi nastaju; istorijska velicina je tezina raspodjele.
test('plan gradova: imena iz scenarija prelaze granicu po povrsini, tezine dijele stanovnistvo', () => {
  assert.equal(resolveCityCount(21600), 3);
  assert.equal(resolveCityCount(21600, Infinity, 7), 7);
  assert.equal(resolveCityCount(21600, 5, 7), 5);
  assert.equal(resolveCityCount(21600, Infinity, 99), 40);
  const plan = buildCityPlan({ km2: 10000, names: ['A', 'B', 'C', 'D', 'E'], weights: [100, 300, 100, null, 0] });
  assert.equal(plan.length, 5);
  assert.equal(plan.reduce((sum, city) => sum + city.population, 0), 30000);
  assert.ok(plan[1].population > plan[0].population);
  // Bez tezine: medijana zadatih (100).
  assert.equal(plan[3].population, plan[0].population);
  assert.equal(plan[0].isCapital, true);
  // Bez imena i tezina ponasanje ostaje kao ranije.
  assert.equal(buildCityPlan({ km2: 10000, stateName: 'X' }).length, resolveCityCount(10000));
});

// REQ-SW-711: trazeni gradovi neprijatelja idu ispred napada; pretenzija je povod za rat.
test('teritorijalne pretenzije: capture_cities ispred napada na drzavu koja drzi trazene gradove', () => {
  const world = { cities: [
    { id: 1, holderStateId: 7 }, { id: 2, holderStateId: 7 }, { id: 3, holderStateId: 8 }, { id: 4, holderStateId: 1 }
  ] };
  assert.deepEqual(claimedCityIdsHeldBy(world, new Set([2, 1, 4]), 7), [1, 2]);
  assert.equal(holdsClaimedCity(world, new Set([3]), 7), false);
  assert.equal(holdsClaimedCity(world, new Set([3]), 8), true);
  const goals = withClaimCaptures(world, [
    { kind: 'defend_border', params: { targetStateId: 8 } },
    { kind: 'attack_state', params: { targetStateId: 7 } }
  ], new Set([1, 3]));
  assert.deepEqual(goals.map((goal) => goal.kind), ['defend_border', 'capture_cities', 'attack_state']);
  assert.deepEqual(goals[1].params.cityIds, [1]);
  assert.deepEqual(withClaimCaptures(world, goals.slice(0, 1), new Set()), goals.slice(0, 1));
});

test('ministar odbrane dodaje zauzimanje trazenih gradova u rat protiv njihovog drzaoca', () => {
  const world = {
    stateId: 1,
    ownStates: new Set([1]),
    enemies: new Set([7]),
    aggressorAgainst: new Set([7]),
    armyPoints: new Map([[1, 100], [7, 50]]),
    warPlan: null,
    cities: [{ id: 11, name: 'Knin', cell: 5, holderStateId: 7, officialStateId: 7 }],
    stateNames: new Map([[7, 'Hrvatska']]),
    armies: [{ armyId: 3, name: 'Vojska', baseCell: null, goals: [] }]
  };
  const params = { attackWhenAggressor: true, counterAttack: false, maxTerritoryPercent: 30, reserveSharePercent: 20 };
  const { actions } = planArmyGoals(world, params, { captureCityIds: new Set([11]) });
  assert.deepEqual(actions[0].goals.map((goal) => goal.kind), ['capture_cities', 'attack_state', 'defend_state']);
  assert.match(actions[0].reason, /Knin/);
});

test('Balkan 1950: svaki grad sa spiska nastaje, ima sastav i velicinu; ciljevi koriste postojece gradove', () => {
  const { template } = getMapTemplate('balkan-1950');
  const territories = template.states.flatMap((state) => state.memberStates ?? [state]);
  const names = new Set(territories.flatMap((territory) => territory.cities));
  assert.ok(names.size >= 180);
  territories.forEach((territory) => {
    const weights = territory.cities.map((name) => template.scenario.cities[name]?.population);
    const plan = buildCityPlan({ km2: territory.territoryKm2, cellCount: territory.territoryKm2 / 100, names: territory.cities, weights });
    assert.equal(plan.length, territory.cities.length, territory.name);
    assert.equal(new Set(territory.cityCells).size, territory.cityCells.length, territory.name);
    territory.cities.forEach((name) => {
      assert.ok(template.scenario.cities[name]?.nationalities, name);
      assert.ok(template.scenario.cities[name]?.population > 0, name);
    });
  });
  // Zapis drzave je lista ciljeva ili { goals, goalSchedule }.
  const bandsOf = (entry) => (Array.isArray(entry) ? [{ goals: entry }] : [{ goals: entry.goals ?? [] }, ...(entry.goalSchedule ?? [])]);
  const claimants = Object.entries(template.scenario.stateGoals).filter(([, entry]) => bandsOf(entry)
    .some((band) => band.goals.some((goal) => goal.kind === 'control_cities' || goal.kind === 'form_state')));
  assert.ok(claimants.length >= 9);
  Object.values(template.scenario.stateGoals).forEach((entry) => bandsOf(entry).forEach((band) => band.goals
    .forEach((goal) => (goal.params.cityNames ?? []).forEach((name) => assert.ok(names.has(name), name)))));
});

test('Balkan 1950 partija: Knin i Vukovar postoje, Zagreb je veci od Knina, sastav prati scenario', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const cities = await all('SELECT id, name, population FROM simulation_cities WHERE simulation_id = ?;', [Number(game.id)]);
  const byName = new Map(cities.map((city) => [city.name, city]));
  assert.ok(cities.length >= 180);
  for (const name of ['Knin', 'Vukovar', 'Glina', 'Bijeljina', 'Prizren', 'Tetovo', 'Blagoevgrad', 'Florina', 'Targu Mureš', 'Prijepolje', 'Kruševac', 'Ptuj', 'Braila']) {
    assert.ok(byName.has(name), name);
  }
  assert.ok(byName.get('Zagreb').population > 5 * byName.get('Knin').population);
  const [serbs] = await all(
    `SELECT n.population FROM simulation_city_population_nationalities n
     JOIN simulation_nationalities e ON e.id = n.nationality_id
     WHERE n.city_id = ? AND e.catalog_key = 'srb';`,
    [byName.get('Knin').id]
  );
  assert.ok(serbs.population / byName.get('Knin').population > 0.6);
});
