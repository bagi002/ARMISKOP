import assert from 'node:assert/strict';
import test from 'node:test';
import { addUnit, all, borderPair, createDeploymentScenario, placeUnit, run, unitRow } from '../helpers/alliedDeploymentHarness.js';

const { getAlliedDeployments, returnUnitFromAlly, sendUnitToAlly } = await import('../../src/services/alliedDeployment/alliedDeploymentService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { issueGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');

const send = (scenario, groupId = scenario.unit.groupId) => sendUnitToAlly(scenario.simulationId, scenario.savezId, { groupId, recipientStateId: scenario.severId });

async function startBattle(scenario, enemy = { personnel: 400 }) {
  const { simulationId, severId, jugId, unit } = scenario;
  const jug = await addUnit(simulationId, jugId, enemy);
  const { left, right } = await borderPair(simulationId, severId, jugId);
  await placeUnit(unit.groupId, left);
  await placeUnit(jug.groupId, right);
  await executeSimulationNextTurn(simulationId);
  const [battle] = await all("SELECT * FROM simulation_battles WHERE simulation_id = ? AND status = 'active';", [simulationId]);
  assert.ok(battle, 'bitka nastaje susretom poslate jedinice i neprijatelja primaoca');
  return { battle, jug };
}

test('slanje: jedinica se racuna kao jedinica primaoca, a posiljalac nije ucesnik rata', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, jugId, savezId, unit } = scenario;
  const eventsBefore = await all('SELECT id FROM simulation_relation_events WHERE simulation_id = ?;', [simulationId]);
  const offersBefore = await all('SELECT id FROM simulation_treaty_offers WHERE simulation_id = ?;', [simulationId]);
  const { deployment, units } = await send(scenario);
  assert.equal(deployment.status, 'active');
  const row = await unitRow(unit.groupId);
  assert.equal(Number(row.state_id), severId);
  assert.equal(Number(row.personnel), 400);
  assert.equal(Number(row.weapons), 400);
  const onMap = units.find((entry) => entry.id === unit.groupId);
  assert.equal(onMap.stateId, severId);
  assert.equal(onMap.deployment.senderStateId, savezId);
  const [capital] = await all('SELECT map_cell FROM simulation_cities WHERE simulation_id = ? AND state_id = ? AND is_capital = 1;', [simulationId, severId]);
  assert.equal(onMap.cell, Number(capital.map_cell), 'stiže u glavni grad saveznika');
  const participants = await all('SELECT state_id FROM simulation_war_participants WHERE simulation_id = ?;', [simulationId]);
  assert.deepEqual(participants.map((entry) => Number(entry.state_id)).sort(), [severId, jugId].sort());
  assert.equal((await all('SELECT id FROM simulation_relation_events WHERE simulation_id = ?;', [simulationId])).length, eventsBefore.length);
  assert.equal((await all('SELECT id FROM simulation_treaty_offers WHERE simulation_id = ?;', [simulationId])).length, offersBefore.length);
  await assert.rejects(() => send(scenario), /već poslata/);
});

test('slanje je zabranjeno bez saveza, za rezervu i za tudju jedinicu', async () => {
  const bare = await createDeploymentScenario({ allied: false });
  await assert.rejects(() => send(bare), /aktivan savez/);
  assert.equal(Number((await unitRow(bare.unit.groupId)).state_id), bare.savezId);

  const scenario = await createDeploymentScenario();
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [scenario.unit.armyId]);
  await assert.rejects(() => send(scenario, Number(reserve.id)), /Rezerva/);
  const foreign = await addUnit(scenario.simulationId, scenario.jugId);
  await assert.rejects(() => send(scenario, foreign.groupId), /ne pripada/);
  const overview = await getAlliedDeployments(scenario.simulationId, scenario.savezId);
  assert.deepEqual(overview.allies.map((ally) => [ally.id, ally.blockedReason]), [[scenario.severId, null]]);
});

test('povratak van bitke: isti ljudi i oruzje u staroj formaciji na teritoriji posiljaoca', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, savezId, unit } = scenario;
  const holding = await run("INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name) VALUES (?, ?, 'holding', 'Brigada');", [simulationId, unit.armyId]);
  await run('UPDATE simulation_army_groups SET parent_group_id = ? WHERE id = ?;', [holding.lastID, unit.groupId]);
  const { deployment } = await send(scenario);
  const { deployment: ended, units } = await returnUnitFromAlly(simulationId, savezId, deployment.id);
  assert.equal(ended.status, 'returned');
  const row = await unitRow(unit.groupId);
  assert.deepEqual([Number(row.army_id), Number(row.parent_group_id), Number(row.personnel), Number(row.weapons)], [unit.armyId, Number(holding.lastID), 400, 400]);
  const [capital] = await all('SELECT map_cell FROM simulation_cities WHERE simulation_id = ? AND state_id = ? AND is_capital = 1;', [simulationId, savezId]);
  assert.equal(units.find((entry) => entry.id === unit.groupId).cell, Number(capital.map_cell));
  assert.deepEqual(await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND is_allied_deployment = 1;', [simulationId]), []);
  await assert.rejects(() => returnUnitFromAlly(simulationId, savezId, deployment.id), /već vraćena/);
});

test('izvorna vojska vise ne postoji: jedinica se vraca u podrazumijevanu vojsku posiljaoca', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, savezId, unit } = scenario;
  const { deployment } = await send(scenario);
  await run('DELETE FROM simulation_armies WHERE id = ?;', [unit.armyId]);
  await returnUnitFromAlly(simulationId, savezId, deployment.id);
  const row = await unitRow(unit.groupId);
  assert.equal(Number(row.state_id), savezId);
  assert.equal(Number(row.is_allied_deployment), 0);
  assert.equal(Number(row.weapons), 400);
});

test('bitka se vodi na strani primaoca, a povratak iz bitke cuva prezivjele i oslobadja angazovanje', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, savezId, unit } = scenario;
  const { deployment } = await send(scenario);
  const { battle } = await startBattle(scenario);
  const [engagement] = await all("SELECT * FROM simulation_battle_engagements WHERE battle_id = ? AND group_id = ? AND status = 'active';", [battle.id, unit.groupId]);
  assert.equal(Number(engagement.state_id), severId);
  assert.deepEqual(await all('SELECT id FROM simulation_war_participants WHERE simulation_id = ? AND state_id = ?;', [simulationId, savezId]), []);
  await executeSimulationNextTurn(simulationId);

  const before = await unitRow(unit.groupId);
  const total = async () => Number((await all(
    'SELECT SUM(w.quantity) AS total FROM simulation_army_weapon_stacks w INNER JOIN simulation_armies a ON a.id = w.army_id WHERE a.simulation_id = ? AND a.state_id IN (?, ?);',
    [simulationId, severId, savezId]
  ))[0].total);
  const weaponsBefore = await total();
  assert.ok(Number(before.personnel) < 400, 'jedinica je imala gubitke');
  const { deployment: ended } = await returnUnitFromAlly(simulationId, savezId, deployment.id);
  assert.equal(ended.status, 'returned');
  const after = await unitRow(unit.groupId);
  assert.equal(Number(after.army_id), unit.armyId);
  assert.equal(Number(after.personnel), Number(before.personnel));
  assert.equal(Number(after.weapons), Number(before.weapons));
  assert.equal(await total(), weaponsBefore, 'ništa nije izgubljeno ni duplirano');
  assert.equal(after.map_order, null);
  assert.deepEqual(await all("SELECT id FROM simulation_battle_engagements WHERE group_id = ? AND status = 'active';", [unit.groupId]), []);
  const [finished] = await all('SELECT status, loser_role FROM simulation_battles WHERE id = ?;', [battle.id]);
  assert.deepEqual([finished.status, finished.loser_role], ['completed', engagement.side], 'strana bez jedinica gubi bitku');
  assert.deepEqual(await all("SELECT id FROM simulation_battle_engagements WHERE battle_id = ? AND status = 'active';", [battle.id]), []);
});

test('poslata jedinica zauzima teritoriju u korist primaoca', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, jugId, unit } = scenario;
  await send(scenario);
  const { left, right } = await borderPair(simulationId, severId, jugId);
  await placeUnit(unit.groupId, left);
  const armyId = Number((await unitRow(unit.groupId)).army_id);
  await issueGroupOrderRecord(simulationId, armyId, unit.groupId, { type: 'move', targetCell: right });
  await executeSimulationNextTurn(simulationId);
  const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
  const { map } = await getSimulationMapRecord(simulationId);
  assert.equal(map.holders[map.landCells.indexOf(right)], severId);
});

test('neuspješan povratak ostavlja jedinicu angažovanu kod saveznika', async () => {
  const scenario = await createDeploymentScenario();
  const { simulationId, severId, savezId, unit } = scenario;
  const { deployment } = await send(scenario);
  const { battle } = await startBattle(scenario);
  await run(`CREATE TEMP TRIGGER stop_deployment_return BEFORE UPDATE OF status ON simulation_allied_deployments
    WHEN NEW.status = 'returned' BEGIN SELECT RAISE(ABORT, 'povratak nije upisan'); END;`);
  try {
    await assert.rejects(() => returnUnitFromAlly(simulationId, savezId, deployment.id), /povratak nije upisan/);
    assert.equal(Number((await unitRow(unit.groupId)).state_id), severId);
    const [engagement] = await all(
      'SELECT status FROM simulation_battle_engagements WHERE battle_id = ? AND group_id = ?;',
      [battle.id, unit.groupId]
    );
    assert.equal(engagement.status, 'active');
    const [battleRow] = await all('SELECT status FROM simulation_battles WHERE id = ?;', [battle.id]);
    assert.equal(battleRow.status, 'active');
    assert.equal((await getAlliedDeployments(simulationId, savezId)).active[0].id, deployment.id);
  } finally {
    await run('DROP TRIGGER stop_deployment_return;');
  }
});
