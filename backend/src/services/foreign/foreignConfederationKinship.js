import { all } from '../../config/database.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Srodnost za pristup konfederaciji (REQ-SW-720): drzava dijeli naciju sa konfederacijom kada je njena titularna
// nacionalnost titularna i za konfederaciju ili za neku njenu clanicu (npr. srpska drzava i SFRJ sa SR Srbijom).
async function sharesConfederationNation(simulationId, stateId, confederationId) {
  const titular = await loadStateNationalityMap(simulationId);
  const own = titular.get(Number(stateId));
  if (!own) return false;
  const members = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationId]
  );
  return [Number(confederationId), ...members.map((row) => Number(row.member_state_id))]
    .filter((id) => id !== Number(stateId))
    .some((id) => Number(titular.get(id)) === Number(own));
}

async function isAtWar(simulationId, stateId) {
  const wars = await listActiveWarSides(simulationId);
  return wars.some((war) => [...war.sides.A, ...war.sides.B].includes(Number(stateId)));
}

export { isAtWar, sharesConfederationNation };
