import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { getSimulationMode } from '../../repositories/simulationPlayerRepository.js';
import { getSimulationMapRecord } from '../simulationMapService.js';

// Odgovori naredjenja jedinicama i baza (REQ-SW-616) nose liste jedinica/baza; u SP/MP prolaze kroz istu
// maglu rata kao /map, pa igrac ni kroz API ne dobija tudje jedinice van vidokruga.
async function fogMapLists(simulationId, playerId, result) {
  if (!result || (!result.units && !result.airBases)) return result;
  if (!resolveModeCapabilities(await getSimulationMode(Number(simulationId))).fogOfWar) return result;
  const view = await getSimulationMapRecord(simulationId, { playerId });
  return {
    ...result,
    ...(result.units ? { units: view.units } : {}),
    ...(result.airBases ? { airBases: view.airBases } : {}),
    fog: view.fog
  };
}

export { fogMapLists };
