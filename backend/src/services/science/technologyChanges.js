import { loadTechnology, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';

// Nivoi države prije i poslije poteza za izvještaj (REQ-SW-1626).
async function loadTechnologyLevels(simulationId, stateId) {
  const ownerOf = await loadTechnologyOwners(simulationId);
  const own = (await loadTechnology(simulationId)).get(ownerOf(stateId)) ?? {};
  return Object.fromEntries(Object.entries(own).map(([branch, entry]) => [branch, entry.level]));
}

export { loadTechnologyLevels };
