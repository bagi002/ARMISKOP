import { modesAllowConfederationTakeover } from '../../../../shared/game/confederationPlay.js';
import { all, run } from '../../config/database.js';
import { findMemberRules, listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import {
  findSimulationPlayer,
  getSimulationMode,
  markConfederationTakeoverUsed
} from '../../repositories/simulationPlayerRepository.js';
import { bootstrapAiState } from '../multiplayer/aiStateBootstrap.js';

// Jednokratni prelaz: igrac sa KF preuzima AI republiku, KF ide na AI (REQ-SW-612). Samo SP/MP.

function fail(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function listAiMemberOptions(simulationId, confederationStateId) {
  const members = await listConfederationRules(simulationId, confederationStateId);
  if (!members.length) return [];
  const rows = await all(
    'SELECT id, player_id FROM simulation_states WHERE simulation_id = ? AND id IN ('
    + members.map(() => '?').join(', ') + ');',
    [simulationId, ...members.map((member) => member.stateId)]
  );
  const playerById = new Map(rows.map((row) => [Number(row.id), row.player_id === null ? null : Number(row.player_id)]));
  return members
    .filter((member) => playerById.get(member.stateId) === null)
    .map((member) => ({ stateId: member.stateId, name: member.name }));
}

async function resolveTakeoverStatus(simulationId, playerId) {
  const mode = await getSimulationMode(simulationId);
  if (!modesAllowConfederationTakeover(mode)) {
    return { available: false, used: false, confederationStateId: null, members: [] };
  }
  const player = await findSimulationPlayer(simulationId, playerId);
  if (!player) return { available: false, used: false, confederationStateId: null, members: [] };
  const owned = await all(
    `SELECT id, name, is_confederation FROM simulation_states
      WHERE simulation_id = ? AND player_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;`,
    [simulationId, playerId]
  );
  const confederation = owned.find((row) => Number(row.is_confederation) === 1);
  if (!confederation) {
    return { available: false, used: player.confederationTakeoverUsed, confederationStateId: null, members: [] };
  }
  const members = await listAiMemberOptions(simulationId, Number(confederation.id));
  return {
    available: !player.confederationTakeoverUsed && members.length > 0,
    used: player.confederationTakeoverUsed,
    confederationStateId: Number(confederation.id),
    confederationName: confederation.name,
    members
  };
}

async function takeOverConfederationMember(simulationId, playerId, memberStateId) {
  const mode = await getSimulationMode(simulationId);
  if (!modesAllowConfederationTakeover(mode)) {
    throw fail('Preuzimanje republike je dostupno samo u single player i multiplayer partiji.');
  }
  const player = await findSimulationPlayer(simulationId, playerId);
  if (!player) throw fail('Igrac nije pronadjen.', 404);
  if (player.confederationTakeoverUsed) throw fail('Preuzimanje republike je vec iskorisceno u ovoj partiji.');

  const membership = await findMemberRules(simulationId, memberStateId);
  if (!membership) throw fail('Izabrana drzava nije republika konfederacije.');

  const [confederation] = await all(
    'SELECT id, player_id FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, membership.confederationStateId]
  );
  if (!confederation || Number(confederation.player_id) !== Number(playerId)) {
    throw fail('Preuzimanje moze samo igrac koji vodi konfederaciju.');
  }

  const [member] = await all(
    'SELECT id, player_id FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, memberStateId]
  );
  if (!member) throw fail('Republika nije pronadjena.', 404);
  if (member.player_id !== null) throw fail('Republika vec ima igraca; mozes preuzeti samo AI republiku.');

  await run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ? AND id = ?;', [
    simulationId, membership.confederationStateId
  ]);
  await run('UPDATE simulation_states SET player_id = ? WHERE simulation_id = ? AND id = ?;', [
    playerId, simulationId, memberStateId
  ]);
  await markConfederationTakeoverUsed(simulationId, playerId);
  await bootstrapAiState(simulationId, membership.confederationStateId, { createArmy: false });

  return {
    confederationStateId: membership.confederationStateId,
    memberStateId: Number(memberStateId),
    takeover: await resolveTakeoverStatus(simulationId, playerId)
  };
}

export { resolveTakeoverStatus, takeOverConfederationMember };
