import assert from 'node:assert/strict';
import test from 'node:test';
import { addUnit, all, borderPair, createDeploymentScenario, placeUnit, run, unitRow } from '../helpers/alliedDeploymentHarness.js';

const { sendUnitToAlly } = await import('../../src/services/alliedDeployment/alliedDeploymentService.js');
const { returnInvalidDeployments } = await import('../../src/services/alliedDeployment/deploymentReturnService.js');
const { alliedDeploymentGuard } = await import('../../src/middleware/alliedDeploymentGuard.js');
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { endTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { issueGroupOrder } = await import('../../src/repositories/movement/unitOrderRepository.js');
const { issueGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { bootstrapStateMilitaryAi } = await import('../../src/services/defense/defenseAiBootstrapService.js');
const { applyGeneralTurns } = await import('../../src/services/general/generalTurnService.js');
const { applyDefenseTurns } = await import('../../src/services/defense/defenseTurnService.js');
const { estimateArmyTurnCosts } = await import('../../src/repositories/simulationArmyReadinessTurnRepository.js');
const { sendSimulationExcessToReserve } = await import('../../src/repositories/simulationArmyExcessRepository.js');
const { applyFogOfWar } = await import('../../../shared/map/index.js');

const send = (scenario) => sendUnitToAlly(scenario.simulationId, scenario.savezId, { groupId: scenario.unit.groupId, recipientStateId: scenario.severId });
const deploymentRow = async (id) => (await all('SELECT * FROM simulation_allied_deployments WHERE id = ?;', [id]))[0];

async function seat(simulationId, stateId, name, seatOrder) {
  const { lastID } = await run('INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, ?, ?);', [simulationId, name, seatOrder]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [lastID, stateId]);
  return Number(lastID);
}

async function guardResult(simulationId, method, path, body = {}) {
  let status = null;
  let passed = false;
  const response = { status(code) { status = code; return this; }, json() { return this; } };
  await alliedDeploymentGuard({ method, path, body, params: { simulationId } }, response, (error) => { if (error) throw error; passed = true; });
  return passed ? 'ok' : status;
}

test('naredjenja daje posiljalac, primalac i ostale izmjene su odbijeni', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, savezId, unit } = scenario;
  await run("UPDATE simulations SET mode = 'single_player' WHERE id = ?;", [simulationId]);
  const sender = await seat(simulationId, savezId, 'Posiljalac', 0);
  await send(scenario);
  const recipient = await seat(simulationId, severId, 'Primalac', 1);
  const armyId = Number((await unitRow(unit.groupId)).army_id);
  const order = `/armies/${armyId}/groups/${unit.groupId}/order`;
  const ask = (playerId, method, path) => authorizeMultiplayerRequest({ method, path, simulationId, playerId, body: {} });
  for (const method of ['POST', 'DELETE']) {
    assert.equal(await ask(sender, method, order), null);
    assert.match(await ask(recipient, method, order), /poslao saveznik/);
  }
  assert.ok(await ask(sender, 'POST', `/armies/${armyId}/groups/${unit.groupId}/disband`));
  assert.equal(await ask(sender, 'GET', `/states/${savezId}/allied-deployments`), null);
  assert.ok(await ask(recipient, 'GET', `/states/${savezId}/allied-deployments`));

  assert.equal(await guardResult(simulationId, 'POST', order, { type: 'hold' }), 'ok');
  for (const [method, path, body] of [
    ['POST', `/armies/${armyId}/groups/${unit.groupId}/disband`], ['POST', `/armies/${armyId}/groups/${unit.groupId}/refill`],
    ['POST', `/armies/${armyId}/weapon-stacks/1/sell`], ['PATCH', `/armies/${armyId}/base-city`], ['DELETE', `/armies/${armyId}`],
    ['POST', `/armies/${unit.armyId}/groups/1/transfer-to-army`, { targetArmyId: armyId }],
    ['POST', `/states/${severId}/mandates/general:${armyId}/options/general.refill`], ['POST', '/tenders', { armyId }]
  ]) assert.equal(await guardResult(simulationId, method, path, body), 409, path);
  assert.equal(await guardResult(simulationId, 'POST', `/armies/${unit.armyId}/groups/1/disband`), 'ok');

  await issueGroupOrderRecord(simulationId, armyId, unit.groupId, { type: 'hold' });
  assert.equal(JSON.parse((await unitRow(unit.groupId)).map_order).issuedBy, 'player');
  await assert.rejects(() => issueGroupOrder(simulationId, armyId, unit.groupId, { type: 'hold' }, { issuedBy: 'general' }), /komanduje pošiljalac/);
});

test('drugi igrac nije primalac; jedinica ide samo AI savezniku ili svojoj drzavi', async () => {
  const scenario = await createDeploymentScenario();
  await run("UPDATE simulations SET mode = 'multiplayer' WHERE id = ?;", [scenario.simulationId]);
  await seat(scenario.simulationId, scenario.savezId, 'A', 0);
  await seat(scenario.simulationId, scenario.severId, 'B', 1);
  await assert.rejects(() => send(scenario), /drugi igrač/);
  await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [scenario.severId]);
  assert.equal((await send(scenario)).deployment.status, 'active');
});

test('AI ministar odbrane i general primaoca ne diraju poslatu jedinicu', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, unit } = scenario;
  const own = await addUnit(simulationId, severId);
  await send(scenario);
  await bootstrapStateMilitaryAi(simulationId, severId, 0);
  const before = await unitRow(unit.groupId);
  assert.deepEqual(await all('SELECT option_key FROM simulation_mandates WHERE army_id = ?;', [Number(before.army_id)]), []);
  await applyDefenseTurns(simulationId);
  await applyGeneralTurns(simulationId);
  assert.deepEqual(await unitRow(unit.groupId), before);
  const reports = await all("SELECT id FROM simulation_mandate_reports WHERE simulation_id = ? AND post = ?;", [simulationId, `general:${own.armyId}`]);
  assert.ok(reports.length > 0, 'general primaoca radi sa svojom vojskom');
});

test('plate, odrzavanje i visak naoruzanja ostaju vojsci posiljaoca', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, savezId, unit } = scenario;
  const before = (await estimateArmyTurnCosts(simulationId, savezId)).get(unit.armyId);
  assert.ok(before.salary > 0 && before.upkeep > 0);
  await send(scenario);
  assert.deepEqual((await estimateArmyTurnCosts(simulationId, savezId)).get(unit.armyId), before);
  assert.equal((await estimateArmyTurnCosts(simulationId, severId)).size, 0);

  await run('UPDATE simulation_army_groups SET personnel = 300 WHERE id = ?;', [unit.groupId]);
  await sendSimulationExcessToReserve(simulationId);
  assert.equal(Number((await unitRow(unit.groupId)).weapons), 300);
  const [reserve] = await all(
    'SELECT SUM(w.quantity) AS total FROM simulation_army_weapon_stacks w INNER JOIN simulation_army_groups g ON g.id = w.group_id WHERE w.army_id = ? AND g.is_default = 1;',
    [unit.armyId]
  );
  assert.equal(Number(reserve.total), 100);
});

test('prestanak saveza ili medjusobni rat automatski vraca jedinicu', async () => {
  const ended = await createDeploymentScenario();
  const { deployment } = await send(ended);
  assert.deepEqual(await returnInvalidDeployments(ended.simulationId), []);
  await endTreaty(ended.treatyId, 'cancelled', 0, 'notice');
  await returnInvalidDeployments(ended.simulationId);
  const closed = await deploymentRow(deployment.id);
  assert.deepEqual([closed.status, closed.end_reason], ['returned', 'alliance_ended']);
  assert.equal(Number((await unitRow(ended.unit.groupId)).army_id), ended.unit.armyId);

  const war = await createDeploymentScenario({ atWar: false });
  const sent = await send(war);
  await createWarRecord(war.simulationId, {
    name: 'Izdaja', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [war.severId], sideBParticipantIds: [war.savezId]
  });
  const returned = await deploymentRow(sent.deployment.id);
  assert.deepEqual([returned.status, returned.end_reason], ['returned', 'war']);
  assert.equal(Number((await unitRow(war.unit.groupId)).weapons), 400);
});

test('pripajanje primaoca vraca jedinicu posiljaocu', async () => {
  const scenario = await createDeploymentScenario({ atWar: false });
  const { deployment } = await send(scenario);
  await run('UPDATE simulation_armies SET state_id = ? WHERE state_id = ?;', [scenario.jugId, scenario.severId]);
  await run('UPDATE simulation_states SET absorbed_into_state_id = ? WHERE id = ?;', [scenario.jugId, scenario.severId]);
  await returnInvalidDeployments(scenario.simulationId);
  assert.equal((await deploymentRow(deployment.id)).end_reason, 'recipient_gone');
  assert.equal(Number((await unitRow(scenario.unit.groupId)).army_id), scenario.unit.armyId);
});

test('potpuno unistena jedinica se ne vraca, a evidencija i vojska se zatvaraju', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, jugId, unit } = scenario;
  const { deployment } = await send(scenario);
  const jug = await addUnit(simulationId, jugId);
  const { left, right } = await borderPair(simulationId, severId, jugId);
  await placeUnit(unit.groupId, left);
  await placeUnit(jug.groupId, right);
  const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
  await executeSimulationNextTurn(simulationId);
  await run('DELETE FROM simulation_army_weapon_stacks WHERE group_id = ?;', [unit.groupId]);
  await run('UPDATE simulation_army_groups SET personnel = 0 WHERE id = ?;', [unit.groupId]);
  const [result] = await returnInvalidDeployments(simulationId);
  assert.equal(result.status, 'lost');
  assert.equal((await deploymentRow(deployment.id)).end_reason, 'destroyed');
  assert.equal(await unitRow(unit.groupId), null);
  assert.deepEqual(await all("SELECT id FROM simulation_battle_engagements WHERE simulation_id = ? AND status = 'active';", [simulationId]), []);
  assert.deepEqual(await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND is_allied_deployment = 1;', [simulationId]), []);
});

test('magla rata: posiljalac vidi svoju poslatu jedinicu, a protivnik samo oznaku primaoca', () => {
  const map = { cols: 12, rows: 1, landCells: [...Array(12).keys()], holders: Array(12).fill(2), officials: Array(12).fill(2) };
  const unit = { id: 1, stateId: 2, parentId: null, cell: 6, deployment: { id: 9, senderStateId: 1 } };
  const states = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const view = (ownIds, holders = map.holders) => applyFogOfWar({ map, holders, states, ownIds, units: [unit] });
  const senderView = view([1]);
  assert.equal(senderView.units[0].deployment.id, 9);
  assert.ok(senderView.fog.visibleCells.includes(6));
  const enemyView = view([3], map.holders.map((holder, index) => (index === 7 ? 3 : holder)));
  assert.equal(enemyView.units[0].stateId, 2);
  assert.equal(enemyView.units[0].deployment, null);
});
