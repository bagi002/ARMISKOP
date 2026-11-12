import { all, run } from '../../config/database.js';
import { NEIGHBOR_START_RELATION } from '../../../../shared/diplomacy/index.js';
import { collectOwnerNeighbors } from '../../../../shared/map/index.js';
import { createMapDomain } from '../../models/simulationMapModel.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { adjustRelation, findTurnNumber } from './relationRepository.js';

// Pocetni odnosi (REQ-SW-361): drzave koje se granice pocinju sa -10. Oznaka se upisuje tek kada simulacija
// ima mapu, pa i postojece simulacije dobijaju pocetno stanje pri prvom pristupu diplomatiji.
async function ensureDiplomacySeeded(simulationId) {
  const [seeded] = await all('SELECT simulation_id FROM simulation_diplomacy_seeds WHERE simulation_id = ?;', [simulationId]);
  if (seeded) return false;
  const map = await findSimulationMap(simulationId);
  if (!map) return false;

  const turn = await findTurnNumber(simulationId);
  const neighbors = collectOwnerNeighbors(createMapDomain(map), map.officials);
  const pairs = new Set();
  neighbors.forEach((others, owner) => {
    others.forEach((other) => {
      const left = Number(owner);
      const right = Number(other);
      if (Number.isFinite(left) && Number.isFinite(right) && left !== right) pairs.add(left < right ? `${left}:${right}` : `${right}:${left}`);
    });
  });
  for (const pair of pairs) {
    const [left, right] = pair.split(':').map(Number);
    await adjustRelation(simulationId, left, right, NEIGHBOR_START_RELATION, turn);
  }
  await run('INSERT OR IGNORE INTO simulation_diplomacy_seeds (simulation_id, seeded_turn) VALUES (?, ?);', [simulationId, turn]);
  return true;
}

export { ensureDiplomacySeeded };
