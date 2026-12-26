import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REVANCHE, computeWarTension, findRevancheOpportunity, planExileKinGrowth, resolveSuperiority
} from '../../../shared/government/index.js';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planArmyGoals } from '../../../shared/military/defenseGoalPlanner.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { loadStateGoalBias, presentStateGoalsForViewer } = await import('../../src/services/government/nationalGoalBiasService.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');

// Revansizam poslije mira u ratu nastalom ustankom (REQ-SW-804, REQ-SW-805, Issue #181).

test('obje strane zavrsenog ustanka imaju trajan cilj jedna prema drugoj', async () => {
  const simulationId = await createEconomySimulation();
  const target = await stateIdByName(simulationId, 'Sever');
  const rebel = await stateIdByName(simulationId, 'Jug');
  const [lostCity, kinCity, otherCity] = (await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [target])).map((row) => Number(row.id));
  assert.ok(otherCity);
  const warId = await insertSimulationWar(simulationId, {
    name: 'Ustanak', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [rebel], sideBParticipantIds: [target]
  });
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [rebel, lostCity]);
  await run('UPDATE simulation_city_population_nationalities SET nationality_id = ? WHERE city_id = ?;', [await nationalityOf(rebel), kinCity]);
  await insertUprising(simulationId, { stateId: rebel, targetStateId: target, nationalityId: null, warId, turnNumber: 0, cityIds: [lostCity], cellCount: 1 });

  // Dok rat iz ustanka traje vaze ciljevi ustanka (REQ-SW-770), ne revansizam.
  assert.equal((await loadStateGoalBias(simulationId, rebel)).revancheStateIds.size, 0);

  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [warId]);
  const insurgent = await loadStateGoalBias(simulationId, rebel);
  assert.deepEqual([...insurgent.revancheStateIds], [target]);
  assert.deepEqual([...insurgent.priorityCityIds], [kinCity]);
  assert.ok(insurgent.captureCityIds.has(kinCity));
  assert.ok(!insurgent.captureCityIds.has(otherCity));
  const victim = await loadStateGoalBias(simulationId, target);
  assert.deepEqual([...victim.revancheStateIds], [rebel]);
  assert.ok(victim.priorityCityIds.has(lostCity));
  const goals = await presentStateGoalsForViewer(simulationId, rebel, { canView: true });
  assert.equal(goals[0].id, `revanche-${rebel}-${target}`);
  assert.deepEqual(goals[0].params.cityIds, [kinCity]);

  // Ustanici su oslobodili sve sunarodnike: njihov cilj je ispunjen, a napadnuta drzava i dalje trazi teritoriju.
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [rebel, kinCity]);
  assert.equal((await loadStateGoalBias(simulationId, rebel)).revancheStateIds.size, 0);
  assert.ok((await loadStateGoalBias(simulationId, target)).priorityCityIds.has(kinCity));
});

test('pogodna prilika: meta u ratu ili nije bitno jaca, nikad uz pakt', () => {
  assert.equal(findRevancheOpportunity({ superiority: 0.3 }), null);
  assert.match(findRevancheOpportunity({ superiority: 0.3, targetWars: [{ name: 'Rat X' }] }), /Rat X/);
  assert.match(findRevancheOpportunity({ superiority: 0.9 }), /nije bar 1.2x/);
  assert.equal(findRevancheOpportunity({ superiority: 2, targetWars: [{ name: 'Rat X' }], pact: true }), null);
  const base = { relation: -60, casusBelli: [REVANCHE.casusBelli, 'nasa nacionalnost u njihovom gradu'], superiority: 0.9, pact: false };
  const plain = computeWarTension(base);
  const seized = computeWarTension({ ...base, opportunity: 'meta je u ratu (Rat X)' });
  assert.equal(seized.value - plain.value, REVANCHE.opportunityTension);
});

test('clanica iste KF kao meta revansizma: KF i ostale clanice ne brane metu', () => {
  const world = { stateId: 2, allies: new Set(), ownStates: new Set([2]), enemies: new Set(), treaties: [], grid: null };
  const context = {
    confederationOf: new Map([[2, 9], [3, 9], [4, 9]]), membersOf: new Map([[9, [2, 3, 4]]]),
    armyPoints: new Map([[2, 100], [3, 100], [4, 500], [9, 500]]), units: []
  };
  assert.deepEqual(resolveSuperiority(world, context, 3), { value: 1, allies: 0 });
});

test('formacija clanice KF vraca gradove sa prednoscu samo kada bi inace napala', () => {
  const COLS = 40;
  const cell = (col) => 20 * COLS + col;
  const world = {
    stateId: 1, grid: createHexGrid(COLS, 40), ownStates: new Set([1]), enemies: new Set([2]), aggressorAgainst: new Set([2]), stateNames: new Map(),
    cities: [{ id: 20, name: 'G20', cell: cell(12), holderStateId: 2, officialStateId: 2 }], warPlan: null,
    armyPoints: new Map([[1, 300], [2, 100]]), armies: [{ armyId: 10, name: 'Vojska', baseCell: cell(5), goals: [] }]
  };
  const params = { attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, defensiveOnly: true };
  const bias = { captureCityIds: new Set([20]), priorityCityIds: new Set([20]) };
  const kinds = (plan) => plan.actions[0].goals.map((goal) => goal.kind);
  assert.deepEqual(kinds(planArmyGoals(world, params, bias)), ['defend_border', 'capture_cities', 'defend_state']);
  assert.deepEqual(kinds(planArmyGoals({ ...world, aggressorAgainst: new Set() }, params, bias)), ['defend_border', 'defend_state']);
});

test('ustanicka drzava ulaze manji dio kase u rast svoje nacije u gradovima mete', () => {
  const cities = [{ id: 1, name: 'Pakrac', population: 4000, liveShare: 0.33, birthPercent: 30 }];
  const full = planExileKinGrowth({ cities, balance: 1e7 });
  const revanche = planExileKinGrowth({ cities, balance: 1e5, budgetShare: REVANCHE.kinGrowthBudgetShare });
  assert.equal(full.cityId, 1);
  assert.ok(revanche === null || revanche.points <= full.points);
  assert.equal(planExileKinGrowth({ cities, balance: 0, budgetShare: REVANCHE.kinGrowthBudgetShare }), null);
});
