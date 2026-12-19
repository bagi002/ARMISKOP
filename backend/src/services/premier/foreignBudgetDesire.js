import { resolveForeignDesire } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { listActiveStateGoals } from '../../repositories/government/nationalGoalRepository.js';
import { listKinMovements } from '../../repositories/nationality/kinMovementRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';

// AI drzava sa neispunjenim ciljem form_state i vladom u egzilu tog imena (REQ-SW-950).
async function loadGoalExileNames(simulationId, stateId) {
  const [state] = await all('SELECT player_id FROM simulation_states WHERE id = ?;', [stateId]);
  if (!state || state.player_id !== null) return [];
  const names = new Set((await listActiveStateGoals(stateId)).filter((goal) => goal.kind === 'form_state')
    .map((goal) => String(goal.params?.formedStateName ?? '').toLocaleLowerCase('sr')));
  if (!names.size) return [];
  return (await listKinMovements(simulationId, stateId)).map((movement) => movement.name)
    .filter((name) => names.has(name.toLocaleLowerCase('sr')));
}

// Zelja kase Spoljni poslovi (REQ-SW-718): grantovi susjedima sa slabim odnosom i dobrovoljne uplate UN.
async function foreignDesire(world, cap) {
  if (!world?.neighborsOf) return resolveForeignDesire({ cap });
  const grants = await loadMandateOptionState(world.stateId, 'foreign.grants', 'foreign');
  const un = await loadMandateOptionState(world.stateId, 'foreign.un', 'foreign');
  const neighbors = [...world.neighborsOf(world.stateId)]
    .filter((id) => !world.ownStates?.has(id) && !world.enemies?.has(id))
    .map((id) => ({ stateId: id, name: world.stateNames?.get?.(id) ?? `Drzava ${id}`, relation: world.relationOf(world.stateId, id) }));
  const exileNames = await loadGoalExileNames(world.simulationId, world.stateId);
  return resolveForeignDesire({ cap, neighbors, grants, un, exileNames });
}

export { foreignDesire };
