import { all } from '../../../config/database.js';
import { listActiveStateGoals } from '../../../repositories/government/nationalGoalRepository.js';
import { listKinMovements } from '../../../repositories/nationality/kinMovementRepository.js';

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

export { loadGoalExileNames };
