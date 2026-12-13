import { resolveForeignDesire } from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';

// Zelja kase Spoljni poslovi (REQ-SW-718): grantovi susjedima sa slabim odnosom i dobrovoljne uplate UN.
async function foreignDesire(world, cap) {
  if (!world?.neighborsOf) return resolveForeignDesire({ cap });
  const grants = await loadMandateOptionState(world.stateId, 'foreign.grants', 'foreign');
  const un = await loadMandateOptionState(world.stateId, 'foreign.un', 'foreign');
  const neighbors = [...world.neighborsOf(world.stateId)]
    .filter((id) => !world.ownStates?.has(id) && !world.enemies?.has(id))
    .map((id) => ({ stateId: id, name: world.stateNames?.get?.(id) ?? `Drzava ${id}`, relation: world.relationOf(world.stateId, id) }));
  return resolveForeignDesire({ cap, neighbors, grants, un });
}

export { foreignDesire };
