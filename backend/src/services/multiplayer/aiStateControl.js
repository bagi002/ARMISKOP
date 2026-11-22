import { all } from '../../config/database.js';
import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { getSimulationMode } from '../../repositories/simulationPlayerRepository.js';

// AI drzava (REQ-SW-574): u modu sa aiStatesWithoutPlayer drzava bez igraca koja nije UN.
// U GM i GM multiplayer partiji AI drzava ne postoji (tamo AI vodi samo GM preko mandata).
async function usesAiStates(simulationId) {
  const mode = await getSimulationMode(simulationId);
  return mode !== null && resolveModeCapabilities(mode).aiStatesWithoutPlayer;
}

async function listAiControlledStateIds(simulationId) {
  if (!(await usesAiStates(simulationId))) return new Set();
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NULL AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.id)));
}

async function isAiControlledState(simulationId, stateId) {
  return (await listAiControlledStateIds(simulationId)).has(Number(stateId));
}

// Iz liste drzava vraca samo AI drzave, bez duplikata i redom kojim su date.
async function filterAiStates(simulationId, stateIds) {
  const ai = await listAiControlledStateIds(simulationId);
  return [...new Set(stateIds.map(Number))].filter((id) => ai.has(id));
}

export { filterAiStates, isAiControlledState, listAiControlledStateIds, usesAiStates };
