import { all } from '../../config/database.js';
import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { resolveDeploymentRecipientBlocker } from '../../../../shared/diplomacy/index.js';
import { listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { loadMovementRelations } from '../../repositories/movement/movementRelationsRepository.js';
import { getSimulationMode } from '../../repositories/simulationPlayerRepository.js';

// Odnosi koji odlucuju o slanju i povratku jedinica (REQ-SW-936, REQ-SW-940): postojece drzave, savezi, ratovi
// (i preko konfederacije) i drzave bez teritorije.
async function loadDeploymentContext(simulationId) {
  const rows = await all(
    'SELECT id, name, color, player_id, absorbed_into_state_id, COALESCE(is_un_entity, 0) AS is_un FROM simulation_states WHERE simulation_id = ? ORDER BY name;',
    [simulationId]
  );
  const states = new Map(rows.map((row) => [Number(row.id), {
    id: Number(row.id), name: row.name, color: row.color ?? null,
    playerId: row.player_id === null ? null : Number(row.player_id),
    isAvailable: row.absorbed_into_state_id === null && Number(row.is_un) !== 1
  }]));
  const allies = (await listActiveTreaties(simulationId)).filter((treaty) => treaty.kind === 'alliance');
  const { relations } = await loadMovementRelations(simulationId);
  const { exileStateIds } = await loadExileJurisdictions(simulationId);
  const { usesSeats } = resolveModeCapabilities(await getSimulationMode(simulationId));

  const isAllied = (left, right) => allies.some((treaty) => (
    (treaty.stateAId === left && treaty.stateBId === right) || (treaty.stateAId === right && treaty.stateBId === left)
  ));
  const isAtWar = (left, right) => (relations.enemies[String(left)] ?? []).map(Number).includes(right);
  const recipientBlocker = (senderId, recipientId) => {
    const recipient = states.get(recipientId);
    return resolveDeploymentRecipientBlocker({
      isAvailable: senderId !== recipientId && Boolean(recipient?.isAvailable),
      isAllied: isAllied(senderId, recipientId),
      isAtWar: isAtWar(senderId, recipientId),
      hasTerritory: !exileStateIds.has(recipientId),
      isOtherPlayer: usesSeats && recipient?.playerId != null && recipient.playerId !== states.get(senderId)?.playerId
    });
  };
  return { states, exileStateIds, isAllied, isAtWar, recipientBlocker };
}

export { loadDeploymentContext };
