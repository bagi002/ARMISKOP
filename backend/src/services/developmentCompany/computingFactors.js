import { all } from '../../config/database.js';
import { resolveTechnologyFactor } from '../../../../shared/science/index.js';
import { loadTechnology, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';

// Map(stateId -> množilac računarstva): nivo vlasnika tehnologije (države ili njene konfederacije).
async function loadComputingFactors(simulationId) {
  const ownerOf = await loadTechnologyOwners(simulationId);
  const technology = await loadTechnology(simulationId);
  const states = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;', [simulationId]);
  return new Map(states.map(({ id }) => [
    Number(id), resolveTechnologyFactor('computing', technology.get(ownerOf(id))?.computing?.level ?? 0)
  ]));
}

export { loadComputingFactors };
