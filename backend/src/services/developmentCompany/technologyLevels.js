import { loadTechnology, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';

// Nivoi tehnologije vlasnika države (konfederacija dijeli sa članicama); otključavaju vrste kompanija (REQ-SW-1723).
async function loadTechnologyLevels(simulationId, stateId) {
  const owner = (await loadTechnologyOwners(simulationId))(stateId);
  const branches = (await loadTechnology(simulationId)).get(owner) ?? {};
  return Object.fromEntries(Object.entries(branches).map(([key, value]) => [key, value.level]));
}

export { loadTechnologyLevels };
