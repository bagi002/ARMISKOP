import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planArmyGoals } from '../../../shared/military/defenseGoalPlanner.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { replaceStateGoals } = await import('../../src/repositories/government/nationalGoalRepository.js');
const { loadStateGoalBias, presentStateGoalsForViewer } = await import('../../src/services/government/nationalGoalBiasService.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');

// Ciljevi poslije ustanka (REQ-SW-770).
const COLS = 40;
const ROWS = 40;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);

test('povratak izgubljene teritorije je trajan prvi cilj, a ustanici traze gradove svog stanovnistva', async () => {
  const simulationId = await createEconomySimulation();
  const target = await stateIdByName(simulationId, 'Sever');
  const rebel = await stateIdByName(simulationId, 'Jug');
  const cities = (await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [target])).map((row) => Number(row.id));
  assert.ok(cities.length >= 2);
  const [lostCity, kinCity] = cities;
  const warId = await insertSimulationWar(simulationId, {
    name: 'Ustanak', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [rebel], sideBParticipantIds: [target]
  });
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [rebel, lostCity]);
  await run('UPDATE simulation_city_population_nationalities SET nationality_id = ? WHERE city_id = ?;', [await nationalityOf(rebel), kinCity]);
  await insertUprising(simulationId, {
    stateId: rebel, targetStateId: target, nationalityId: null, warId, turnNumber: 0, cityIds: [lostCity], cellCount: 1
  });

  // Novi raspon rasporeda mijenja listu ciljeva, ali ne brise povratak teritorije ni njegov red.
  await replaceStateGoals(simulationId, target, [
    { kind: 'unify_with', priority: 1, params: { targetStateId: rebel, avoidStateIds: [rebel] } }
  ]);
  const goals = await presentStateGoalsForViewer(simulationId, target, { canView: true });
  assert.deepEqual(goals.map((goal) => [goal.kind, goal.priority]), [['control_cities', 1], ['strengthen_army', 2], ['unify_with', 3]]);
  assert.deepEqual(goals[0].params.cityIds, [lostCity]);
  const loser = await loadStateGoalBias(simulationId, target);
  assert.deepEqual([...loser.priorityCityIds], [lostCity]);
  assert.ok(loser.captureCityIds.has(lostCity));
  assert.equal(loser.aggressionPenalty(rebel), 0);

  const insurgent = await loadStateGoalBias(simulationId, rebel);
  assert.deepEqual([...insurgent.priorityCityIds], [kinCity]);
  assert.equal(insurgent.captureCityIds.size, 0);

  // Poslije rata: prioritet ustanka zamjenjuje revansizam (REQ-SW-804), a cilj povratka ostaje.
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [warId]);
  assert.deepEqual([...(await loadStateGoalBias(simulationId, rebel)).revancheStateIds], [target]);
  assert.equal((await loadStateGoalBias(simulationId, target)).reclaimCityIds.size, 1);

  // Vracen grad: cilj ostaje upisan, ali vise ne trazi napad.
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [target, lostCity]);
  assert.equal((await loadStateGoalBias(simulationId, target)).reclaimCityIds.has(lostCity), false);
  assert.equal((await presentStateGoalsForViewer(simulationId, target, { canView: true }))[0].priority, 1);
});

test('ministar stavlja gradove sa prednoscu ispred oslobadjanja i drugih napada', () => {
  const city = (id, col, holderStateId, officialStateId = holderStateId) => ({ id, name: `G${id}`, cell: cellOf(col, 20), holderStateId, officialStateId });
  const world = {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set([2, 3]), aggressorAgainst: new Set([2, 3]), stateNames: new Map(),
    cities: [city(20, 10, 2), city(21, 35, 2), city(22, 12, 2, 1), city(30, 8, 3)], warPlan: null, armyPoints: new Map([[1, 300], [2, 100], [3, 100]]),
    armies: [{ armyId: 10, name: 'Vojska', baseCell: cellOf(5, 20), goals: [] }]
  };
  const params = { attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, liberate: true };
  const bias = { captureCityIds: new Set([20, 21]), priorityCityIds: new Set([21, 99]) };
  const [{ goals }] = planArmyGoals(world, params, bias).actions;
  assert.deepEqual(goals[0], { kind: 'capture_cities', params: { cityIds: [21], first: true } });
  assert.equal(goals[1].kind, 'liberate');
  assert.deepEqual(goals.filter((goal) => goal.kind === 'capture_cities').slice(1), [{ kind: 'capture_cities', params: { cityIds: [20] } }]);
  world.armies[0].goals = goals.map((goal) => ({ ...goal, setBy: 'minister' }));
  assert.equal(planArmyGoals(world, params, bias).actions.length, 0);
});

test('general prvo salje snage ka gradu sa prednoscu', () => {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : 2);
  const own = [{
    id: 1, armyId: 10, stateId: 1, parentId: null, unitType: 'infantry', cell: cellOf(15, 20), strength: 300, order: null,
    engagedBattleId: null, zone: 'active', phase: null, baseBound: false
  }];
  const planWith = (first) => planMoveFight({
    armyId: 10, stateId: 1, grid, holderByCell,
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(15, 20),
    cities: [
      { id: 1, name: 'Obican', cell: cellOf(24, 2), officialStateId: 2 }, { id: 2, name: 'Sunarodnici', cell: cellOf(24, 38), officialStateId: 2 }
    ],
    airBases: [], units: own, armyUnits: own, armyGroups: [{ id: 1, parentId: null, type: 'unit', isDefault: false }],
    battles: [], cellCounts: new Map(), stateNames: { 2: 'Istok' },
    goals: [
      { id: 1, kind: 'capture_cities', priority: 1, params: { cityIds: [2], ...(first ? { first: true } : {}) } },
      { id: 2, kind: 'capture_cities', priority: 2, params: { cityIds: [1] } }
    ]
  }, { reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5 }).actions.map((action) => action.reason);
  assert.match(planWith(false)[0], /Obican/);
  assert.match(planWith(true)[0], /Sunarodnici/);
});
