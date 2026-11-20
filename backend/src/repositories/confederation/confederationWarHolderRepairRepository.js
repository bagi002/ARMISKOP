import { all } from '../../config/database.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { loadMovementRelations } from '../movement/movementRelationsRepository.js';
import { resolveEnemyStates } from '../../../../shared/movement/index.js';

// Ispravka postojece mape (REQ-SW-527): plijen rata konfederacije koji drze clanice
// prelazi na samu konfederaciju (holder), uz km2 i uskladjivanje gradova.
async function repairConfederationWarHolders(simulationId) {
  const map = await findSimulationMap(simulationId);
  if (!map) return { repairedCells: 0, byConfederation: [] };

  const movement = await loadMovementRelations(simulationId);
  const confIds = [...movement.isConfederation];
  if (!confIds.length) return { repairedCells: 0, byConfederation: [] };

  const movedByPair = new Map();
  let repairedCells = 0;
  const byConfederation = [];

  for (const confederationId of confIds) {
    const members = new Set(movement.membersOf.get(confederationId) ?? []);
    const enemies = resolveEnemyStates(movement.relations, confederationId);
    if (!enemies.size || !members.size) continue;

    let count = 0;
    map.landCells.forEach((cell, local) => {
      const holder = Number(map.holders[local]);
      const official = Number(map.officials[local]);
      if (!members.has(holder)) return;
      if (!enemies.has(official)) return;
      map.holders[local] = confederationId;
      const key = `${holder}>${confederationId}`;
      movedByPair.set(key, (movedByPair.get(key) ?? 0) + 1);
      count += 1;
    });
    if (count) byConfederation.push({ confederationId, cells: count });
    repairedCells += count;
  }

  if (!repairedCells) return { repairedCells: 0, byConfederation: [] };

  await saveMapOwnership(map);
  for (const [key, count] of movedByPair) {
    const [from, to] = key.split('>').map(Number);
    await moveTerritoryKm2(from, to, count * map.cellKm2);
  }
  await syncSimulationCities(simulationId);
  return { repairedCells, byConfederation, km2: repairedCells * map.cellKm2 };
}

export { repairConfederationWarHolders };
