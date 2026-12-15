import { planConfederationExitRepatriation, summarizeRepatriation } from '../../../../shared/education/engineerRepatriationPolicy.js';
import { all } from '../../config/database.js';
import { listSimulationEngineers, updateEngineerState } from '../../repositories/simulationEngineerRepository.js';

// REQ-SW-819: posle izlaska clanice iz konfederacije inzenjeri se vracaju u svoje drzave.
// Poziva se kada je clanstvo vec obrisano; ministar koji je otisao gubi funkciju na sledecem potezu
// (deleteMismatchedGovernmentPosts).
async function loadStateNames(simulationId, ids) {
  if (!ids.length) return {};
  const rows = await all(
    `SELECT id, name FROM simulation_states WHERE simulation_id = ? AND id IN (${ids.map(() => '?').join(', ')});`,
    [simulationId, ...ids]
  );
  return Object.fromEntries(rows.map((row) => [Number(row.id), row.name]));
}

async function repatriateEngineersOnConfederationExit(simulationId, { leavingStateId, confederationStateId, turnNumber }) {
  const memberRows = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  );
  const remainingStateIds = [Number(confederationStateId), ...memberRows.map((row) => Number(row.member_state_id))];
  const names = await loadStateNames(simulationId, [Number(leavingStateId), ...remainingStateIds]);
  const moves = planConfederationExitRepatriation(await listSimulationEngineers(simulationId), {
    leavingStateId, remainingStateIds, turnNumber, names
  });
  for (const move of moves) await updateEngineerState(move.engineer);
  return { ...summarizeRepatriation(moves), moves: moves.length };
}

export { repatriateEngineersOnConfederationExit };
