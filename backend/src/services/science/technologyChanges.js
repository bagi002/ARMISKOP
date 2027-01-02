import { TECHNOLOGY_BRANCHES } from '../../../../shared/science/index.js';
import { loadTechnology, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';

// Nivoi države prije i poslije poteza za izvještaj (REQ-SW-1626).
async function loadTechnologyLevels(simulationId, stateId) {
  const ownerOf = await loadTechnologyOwners(simulationId);
  const own = (await loadTechnology(simulationId)).get(ownerOf(stateId)) ?? {};
  return Object.fromEntries(Object.entries(own).map(([branch, entry]) => [branch, entry.level]));
}

// Izvještaj započet prije ove dopune nema polazne nivoe, pa nema ni promjena.
function listTechnologyChanges(before, after) {
  if (!before) return [];
  return TECHNOLOGY_BRANCHES.map(({ key, label }) => ({ key, label, before: before[key] ?? 0, after: after[key] ?? 0 }))
    .filter((entry) => entry.before !== entry.after);
}

export { listTechnologyChanges, loadTechnologyLevels };
