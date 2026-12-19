import { hidesExileGovernments, resolveHiddenExileIds } from '../../../../shared/game/index.js';
import { listExileStateIds } from '../simulationCityEconomyContextRepository.js';
import { findSimulationMapForEconomy } from '../simulationMapRepository.js';
import { getSimulationMode, mapStatePlayers } from '../simulationPlayerRepository.js';

// Vlade u egzilu prema trenutnim drzaocima ćelija mape; partija bez mape nema egzil.
async function loadExileStateIdSet(simulationId) {
  return listExileStateIds(simulationId, await findSimulationMapForEconomy(simulationId));
}

// Vlade u egzilu koje igrač iz x-player-id ne vidi u tabeli država i statistici (REQ-SW-1140, REQ-SW-1141).
async function loadHiddenExileIds(simulationId, playerId) {
  const mode = await getSimulationMode(simulationId);
  if (!hidesExileGovernments(mode)) return new Set();
  const owners = await mapStatePlayers(simulationId);
  const ownIds = playerId
    ? [...owners.entries()].filter(([, owner]) => owner === Number(playerId)).map(([stateId]) => stateId)
    : [];
  return resolveHiddenExileIds({ mode, exileStateIds: await loadExileStateIdSet(simulationId), ownIds });
}

export { loadExileStateIdSet, loadHiddenExileIds };
