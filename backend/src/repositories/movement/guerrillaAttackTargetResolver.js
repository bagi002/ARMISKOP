import { all } from '../../config/database.js';
import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import {
  GUERRILLA_ATTACK_DENIED_MESSAGE, GUERRILLA_NOT_SPOTTED_MESSAGE, isGuerrillaSpottedBy, resolveGuerrillaAttackMode, resolveOwnStates
} from '../../../../shared/movement/index.js';
import { getSimulationMode } from '../simulationPlayerRepository.js';
import { orderError } from './orderTargetResolver.js';

// Cilj "Napadni" na gerilsku jedinicu (REQ-SW-1170, REQ-SW-1171): napada država u ratu sa vladom u egzilu
// (bitka) ili država jurisdikcije (okršaj). U modu sa maglom rata meta mora biti uočena, pa se skrivena gerila
// ne može napasti ni slanjem ID-ja mimo mape.
async function listAlliedBattleIds(simulationId, groupId, ownStates) {
  const rows = await all(
    `SELECT b.id, b.attacker_state_id, b.defender_state_id FROM simulation_battle_engagements e
     INNER JOIN simulation_battles b ON b.id = e.battle_id
     WHERE e.simulation_id = ? AND e.group_id = ? AND e.status = 'active' AND b.status = 'active';`,
    [simulationId, groupId]
  );
  return rows.filter((row) => ownStates.has(Number(row.attacker_state_id)) || ownStates.has(Number(row.defender_state_id)))
    .map((row) => Number(row.id));
}

function toSpotterUnits(rows) {
  return rows.filter((row) => row.group_type === 'unit' && row.map_cell !== null && row.map_cell !== undefined)
    .map((row) => ({ id: Number(row.id), stateId: Number(row.state_id), cell: Number(row.map_cell) }));
}

async function resolveGuerrillaAttackTarget({ simulationId, context, relations, armyStateId, targetRow, rows }) {
  const mode = resolveGuerrillaAttackMode(relations, armyStateId, targetRow.state_id);
  if (!mode) throw orderError(GUERRILLA_ATTACK_DENIED_MESSAGE);
  const guerrillaFog = resolveModeCapabilities(await getSimulationMode(simulationId)).fogOfWar === true;
  const cell = Number(targetRow.map_cell);
  if (guerrillaFog) {
    const alliedBattleIds = await listAlliedBattleIds(simulationId, Number(targetRow.id), resolveOwnStates(relations, armyStateId));
    const guerrilla = { id: Number(targetRow.id), cell, engagedBattleId: alliedBattleIds[0] ?? null };
    const spotted = isGuerrillaSpottedBy({
      grid: context.grid, relations, attackerStateId: armyStateId, guerrilla, units: toSpotterUnits(rows), alliedBattleIds
    });
    if (!spotted) throw orderError(GUERRILLA_NOT_SPOTTED_MESSAGE);
  }
  return { target: { groupId: Number(targetRow.id), cell, guerrilla: true, attackMode: mode, guerrillaFog }, cell };
}

export { resolveGuerrillaAttackTarget };
