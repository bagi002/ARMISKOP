import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { decideExileAiAction, findExileAiRule, findScenarioExileRules } from '../../../shared/government/scenarioExileAiRules.js';
import { planFormStateKinAction } from '../../../shared/government/formStateKinPolicy.js';

const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { saveStateNameSchedule } = await import('../../src/repositories/stateNames/stateNameScheduleRepository.js');
const { checkScenarioExileAction } = await import('../../src/services/exile/scenarioExileAiGate.js');
const { decideScenarioExileConsent } = await import('../../src/services/exile/scenarioExileConsent.js');

// Issue #652 / REQ-SW-1279: AI pravila Balkanike za vlade u egzilu (Srbija, Hrvatska, Albanija).

async function insertState(simulationId, name, confederation = 0) {
  const { lastID } = await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, ?);',
    [simulationId, name, confederation]
  );
  return Number(lastID);
}

async function joinFederation(simulationId, fedId, memberId) {
  await run('INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);',
    [simulationId, fedId, memberId]);
}

async function leaveFederation(simulationId, memberId) {
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, memberId]);
}

// Sever = NR Srbija, Jug = NR Hrvatska (po imenu sa starta), obje u FNR Jugoslaviji; Albanija van federacije.
async function createBalkanika(mapName = 'Balkanika') {
  const id = await createEconomySimulation();
  await run('UPDATE simulations SET map_name = ?, current_year = 1990 WHERE id = ?;', [mapName, id]);
  const world = { id, srb: await stateIdByName(id, 'Sever'), hr: await stateIdByName(id, 'Jug') };
  world.fed = await insertState(id, 'SFR Jugoslavija', 1);
  world.alb = await insertState(id, 'Republika Albanija');
  for (const member of [world.srb, world.hr]) await joinFederation(id, world.fed, member);
  const schedule = (stateId, baseName, startConfederationId, list = []) => saveStateNameSchedule(id, {
    stateId, baseName, baseArmyNames: [], startConfederationId, schedule: list
  });
  await schedule(world.fed, 'FNR Jugoslavija', null, [{ event: 'federation_rump', name: 'SR Jugoslavija' }]);
  await schedule(world.srb, 'NR Srbija', world.fed);
  await schedule(world.hr, 'NR Hrvatska', world.fed);
  await schedule(world.alb, 'NR Albanija', null);
  return world;
}

const check = (world, sponsor, host, action) => checkScenarioExileAction(world.id, sponsor, host, action);

async function placeJnaUnit(world) {
  const map = await findSimulationMap(world.id);
  const cell = map.landCells.find((_, local) => Number(map.holders[local]) === world.hr);
  const army = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [world.id, world.fed, 'JNA']);
  const group = await run("INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name, map_cell) VALUES (?, ?, 'unit', 'Brigada', ?);",
    [world.id, army.lastID, cell]);
  return Number(group.lastID);
}

test('pravila: Srbija/Hrvatska po izlasku, proglašenju i odlasku JNA; Albanija po SRJ (REQ-SW-1279)', () => {
  const rules = findScenarioExileRules('balkan-1950');
  assert.equal(findScenarioExileRules('drugi-scenario'), null);
  const srbHr = findExileAiRule(rules, 'NR Srbija', 'NR Hrvatska');
  assert.equal(findExileAiRule(rules, 'NR Srbija', 'NR Makedonija'), null);
  assert.equal(decideExileAiAction(srbHr, 'fund', { sponsorLeftFederation: false }).allowed, false);
  assert.equal(decideExileAiAction(srbHr, 'fund', { sponsorLeftFederation: true }).allowed, true);
  assert.equal(decideExileAiAction(srbHr, 'units', { hostDeclared: false }).allowed, false);
  assert.equal(decideExileAiAction(srbHr, 'units', { hostDeclared: true }).allowed, true);
  assert.equal(decideExileAiAction(srbHr, 'uprising', { hostIndependent: true, federalUnitsOnHost: 1 }).allowed, false);
  assert.equal(decideExileAiAction(srbHr, 'uprising', { hostIndependent: true, federalUnitsOnHost: 0 }).allowed, true);
  const kosovo = findExileAiRule(rules, 'NR Albanija', 'NR Srbija');
  assert.equal(decideExileAiAction(kosovo, 'fund', { breakupStarted: false }).allowed, false);
  assert.equal(decideExileAiAction(kosovo, 'fund', { breakupStarted: true }).allowed, true);
  assert.equal(decideExileAiAction(kosovo, 'units', { year: 1994, rumpYear: 1992 }).allowed, false);
  assert.equal(decideExileAiAction(kosovo, 'units', { year: 1995, rumpYear: 1992 }).allowed, true);
  assert.equal(decideExileAiAction(kosovo, 'uprising', { year: 1996, rumpYear: 1992 }).allowed, false);
  assert.equal(decideExileAiAction(kosovo, 'uprising', { year: 1997, rumpYear: 1992 }).allowed, true);
  assert.equal(decideExileAiAction(kosovo, 'uprising', { year: 2050, rumpYear: null }).allowed, false);
});

test('AI planer ne finansira, ne osniva i ne diže ustanak kada scenario ne dozvoljava (REQ-SW-1279)', () => {
  const input = {
    goals: [{ kind: 'form_state', priority: 1, params: { formedStateName: 'Krajina', hostStateId: 7 } }],
    movements: [{ id: 50, name: 'Krajina', hostStateId: 7, funded: 0, uprisingTargets: [{ stateId: 7, name: 'Host', cities: [{ id: 1, population: 100 }] }] }],
    foreignBalance: 1e9
  };
  assert.equal(planFormStateKinAction(input).type, 'uprising');
  assert.equal(planFormStateKinAction({ ...input, isActionAllowed: (action) => action !== 'uprising' }).type, 'fund');
  assert.equal(planFormStateKinAction({ ...input, isActionAllowed: () => false }), null);
  const founding = { ...input, movements: [], hostCandidates: [{ stateId: 7, name: 'Host' }] };
  assert.equal(planFormStateKinAction(founding).type, 'found');
  assert.equal(planFormStateKinAction({ ...founding, isActionAllowed: () => false }), null);
});

test('Srbija (AI) finansira tek po izlasku iz KF; jedinice po proglašenju; ustanak po nezavisnosti bez JNA (REQ-SW-1279)', async () => {
  const world = await createBalkanika();
  assert.equal((await check(world, world.srb, world.hr, 'fund')).allowed, false);
  assert.equal((await check(world, world.srb, world.hr, 'units')).allowed, false);
  assert.equal((await check(world, world.srb, world.hr, 'uprising')).allowed, false);

  await run("INSERT INTO simulation_independence_crises (simulation_id, confederation_state_id, republic_state_id, declared_turn, status) VALUES (?, ?, ?, 1, 'awaiting_response');",
    [world.id, world.fed, world.hr]);
  assert.equal((await check(world, world.srb, world.hr, 'units')).allowed, true);
  assert.equal((await check(world, world.srb, world.hr, 'uprising')).allowed, false);

  await leaveFederation(world.id, world.hr);
  const unitId = await placeJnaUnit(world);
  const blocked = await check(world, world.srb, world.hr, 'uprising');
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason, /federalne vojske/);
  await run('UPDATE simulation_army_groups SET map_cell = NULL WHERE id = ?;', [unitId]);
  assert.equal((await check(world, world.srb, world.hr, 'uprising')).allowed, true);

  assert.equal((await check(world, world.srb, world.hr, 'fund')).allowed, false);
  await leaveFederation(world.id, world.srb);
  assert.equal((await check(world, world.srb, world.hr, 'fund')).allowed, true);
});

test('Albanija (AI): finansiranje od raspada, jedinice 3 i ustanak 5 godina poslije SRJ; stara mapa Balkan 1950 (REQ-SW-1279)', async () => {
  const world = await createBalkanika('Balkan 1950');
  assert.equal((await check(world, world.alb, world.srb, 'fund')).allowed, false);
  await leaveFederation(world.id, world.hr);
  assert.equal((await check(world, world.alb, world.srb, 'fund')).allowed, true);
  assert.equal((await check(world, world.alb, world.srb, 'units')).allowed, false);

  await run("INSERT INTO simulation_state_name_changes (simulation_id, state_id, turn_number, year, old_name, new_name) VALUES (?, ?, 10, 1992, 'SFR Jugoslavija', 'SR Jugoslavija');",
    [world.id, world.fed]);
  const setYear = (year) => run('UPDATE simulations SET current_year = ? WHERE id = ?;', [year, world.id]);
  await setYear(1994);
  assert.equal((await check(world, world.alb, world.fed, 'units')).allowed, false);
  await setYear(1995);
  assert.equal((await check(world, world.alb, world.srb, 'units')).allowed, true);
  assert.equal((await check(world, world.alb, world.srb, 'uprising')).allowed, false);
  await setYear(1997);
  assert.equal((await check(world, world.alb, world.srb, 'uprising')).allowed, true);
});

test('igrač-pokrovitelj i drugi scenario nemaju ograničenja (REQ-SW-1279)', async () => {
  const world = await createBalkanika();
  const player = await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [world.id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.lastID, world.srb]);
  for (const action of ['fund', 'units', 'uprising']) assert.equal((await check(world, world.srb, world.hr, action)).allowed, true);
  assert.equal((await check(world, world.alb, world.srb, 'fund')).allowed, false);

  const other = await createBalkanika('Drugi svijet');
  for (const action of ['fund', 'units', 'uprising']) assert.equal((await check(other, other.srb, other.hr, action)).allowed, true);
});

test('AI matična država odbija zahtjev vlade u egzilu dok uslov nije ispunjen (REQ-SW-1279)', async () => {
  const world = await createBalkanika();
  const movement = await insertState(world.id, 'Republika Srpska Krajina');
  await run('INSERT INTO simulation_kin_movements (simulation_id, movement_state_id, sponsor_state_id, host_state_id, created_turn) VALUES (?, ?, ?, ?, 0);',
    [world.id, movement, world.srb, world.hr]);
  const decision = (kind, payload) => ({ kind, stateId: world.srb, payload: { movementStateId: movement, ...payload } });
  const formation = await decideScenarioExileConsent(world.id, decision('exile_unit_formation', {}));
  assert.equal(formation.accept, false);
  assert.match(formation.reason, /nezavisnost/);
  assert.equal((await decideScenarioExileConsent(world.id, decision('exile_uprising_approval', { targetStateId: world.hr }))).accept, false);

  await leaveFederation(world.id, world.hr);
  assert.equal((await decideScenarioExileConsent(world.id, decision('exile_unit_formation', {}))).accept, true);
  assert.equal((await decideScenarioExileConsent(world.id, decision('exile_uprising_approval', { targetStateId: world.hr }))).accept, true);
  const [row] = await all('SELECT COUNT(*) AS n FROM simulation_kin_movements WHERE simulation_id = ?;', [world.id]);
  assert.equal(Number(row.n), 1);
});
