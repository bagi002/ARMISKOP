import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { issueGroupOrderRecord, cancelGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { getBattleDetailRecord } = await import('../../src/services/simulationBattleService.js');
const {
  buildAirBaseRecord, getBattleRulesRecord, renameBattleRecord, updateBattleRulesRecord
} = await import('../../src/services/battles/contactBattleActionService.js');
const { createHexGrid, neighborIndex } = await import('../../../shared/map/hexGrid.js');
const { cellDistanceKm } = await import('../../../shared/movement/index.js');

async function setupUnit(simulationId, stateId, { personnel, rifles, attack }) {
  await createSimulationArmyRecord(simulationId, { name: `Vojska ${stateId}`, stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  await createSimulationArmyGroupRecord(simulationId, Number(army.id), {
    parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel
  });
  const [group] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 0;', [Number(army.id)]);
  const groupId = Number(group.id);
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, 'Puska', 'small_arms', ?, ?, 10, 1, ?, 2030, 1);`,
    [simulationId, Number(army.id), groupId, attack, attack, rifles]
  );
  return { armyId: Number(army.id), groupId };
}

// Par susjednih celija na granici Sever/Jug, van gradova.
async function borderPair(simulationId, severId, jugId) {
  const record = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const holderByCell = new Map(record.map.landCells.map((cell, local) => [cell, record.map.holders[local]]));
  const cityCells = new Set(record.cities.map((city) => city.cell));
  for (const [cell, holder] of holderByCell) {
    if (holder !== severId || cityCells.has(cell)) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (holderByCell.get(next) === jugId && !cityCells.has(next)) return { severCell: cell, jugCell: next, holderByCell };
    }
  }
  throw new Error('Nema granice Sever/Jug.');
}

test('bitka susreta: nastaje kretanjem, runda u sledecem potezu, porazeni se prinudno povlace', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const sever = await setupUnit(simulationId, severId, { personnel: 400, rifles: 400, attack: 60 });
  const jug = await setupUnit(simulationId, jugId, { personnel: 60, rifles: 60, attack: 5 });
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'Sever', sideBName: 'Jug', sideAParticipantIds: [severId], sideBParticipantIds: [jugId]
  });
  const { severCell, jugCell } = await borderPair(simulationId, severId, jugId);
  await run('UPDATE simulation_army_groups SET map_cell = ? WHERE id = ?;', [severCell, sever.groupId]);
  await run('UPDATE simulation_army_groups SET map_cell = ? WHERE id = ?;', [jugCell, jug.groupId]);

  await executeSimulationNextTurn(simulationId);
  const [battle] = await all("SELECT * FROM simulation_battles WHERE simulation_id = ? AND origin = 'contact';", [simulationId]);
  assert.ok(battle, 'bitka nastaje susretom');
  assert.match(battle.name, /^Bitka kod /);
  assert.equal(Number(battle.rounds_played), 0, 'prva runda je u sledecem potezu');
  assert.ok(Number(battle.ref_attacker_points) > 0 && Number(battle.ref_defender_points) > 0);
  const engagements = await all("SELECT group_id, side FROM simulation_battle_engagements WHERE battle_id = ? AND status = 'active';", [battle.id]);
  assert.deepEqual(engagements.map((row) => Number(row.group_id)).sort((a, b) => a - b), [sever.groupId, jug.groupId].sort((a, b) => a - b));
  const map = await getSimulationMapRecord(simulationId);
  assert.equal(map.battles[0].centerCell, Number(battle.map_center_cell));

  await renameBattleRecord(simulationId, battle.war_id, battle.id, { name: 'Bitka na granici' });
  let detail = await getBattleDetailRecord(simulationId, battle.war_id, battle.id);
  assert.equal(detail.battle.name, 'Bitka na granici');
  assert.equal(detail.contact.attacker.breakRatio, 0.4);

  for (let turn = 0; turn < 5 && detail.battle.status === 'active'; turn += 1) {
    await executeSimulationNextTurn(simulationId);
    detail = await getBattleDetailRecord(simulationId, battle.war_id, battle.id);
  }
  assert.equal(detail.battle.status, 'completed');
  assert.equal(detail.battle.territoryTransfer, 0, 'bitka ne mijenja teritoriju');
  const jugSide = Number(battle.attacker_side === 'A' ? 0 : 1) === 0 ? 'defender' : 'attacker';
  assert.equal(detail.battle.loserRole, jugSide);
  // Povlacenje (50 km = 5 celija) pjesadija stigne u istom potezu, pa stoji na svojoj teritoriji.
  const [jugRow] = await all('SELECT map_cell FROM simulation_army_groups WHERE id = ?;', [jug.groupId]);
  const after = await borderPair(simulationId, severId, jugId);
  const { map: finalMap } = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(finalMap.cols, finalMap.rows);
  assert.equal(after.holderByCell.get(Number(jugRow.map_cell)), jugId);
  assert.ok(cellDistanceKm(grid, Number(jugRow.map_cell), Number(battle.map_center_cell)) >= 50);

  const forced = { type: 'retreat', forced: true, unitTarget: Number(jugRow.map_cell), path: [Number(jugRow.map_cell)], target: {} };
  await run('UPDATE simulation_army_groups SET map_order = ? WHERE id = ?;', [JSON.stringify(forced), jug.groupId]);
  await assert.rejects(() => cancelGroupOrderRecord(simulationId, jug.armyId, jug.groupId), /prinudnom/);
});

test('vazduhoplovna baza se gradi iz vojne kase van grada; pravila bitaka po simulaciji', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const { severCell, jugCell } = await borderPair(simulationId, severId, jugId);
  const [before] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  const built = await buildAirBaseRecord(simulationId, { stateId: severId, cell: severCell });
  assert.equal(built.airBase.stateId, severId);
  const [after] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  assert.equal(Number(before.starting_budget) - Number(after.starting_budget), 120000);
  await assert.rejects(() => buildAirBaseRecord(simulationId, { stateId: severId, cell: jugCell }), /drži/);
  await assert.rejects(() => buildAirBaseRecord(simulationId, { stateId: severId, cell: severCell }), /već postoji/);
  const map = await getSimulationMapRecord(simulationId);
  assert.equal(map.airBases.length, 1);

  await executeSimulationNextTurn(simulationId);
  const [upkeep] = await all("SELECT amount FROM simulation_state_turn_expenses WHERE state_id = ? AND category = 'air_base_upkeep';", [severId]);
  assert.equal(Number(upkeep.amount), 3000);

  assert.equal((await getBattleRulesRecord(simulationId)).rules.contactKm, 30);
  const updated = await updateBattleRulesRecord(simulationId, { contactKm: 50, defenderBreakRatio: 0.3 });
  assert.equal(updated.rules.contactKm, 50);
  assert.equal(updated.rules.defenderBreakRatio, 0.3);
  assert.equal(updated.rules.attackerBreakRatio, 0.4);
  await assert.rejects(() => issueGroupOrderRecord(simulationId, 999999, 1, { type: 'hold' }));
});
