import { all } from '../../config/database.js';
import { findTitularNationalityId, loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';

// Samostalne drzave iste titularne nacionalnosti (van KF i UN) — razlog da clanica tezi nezavisnosti (REQ-SW-645).
async function listKinStandaloneStates({ simulationId, stateId, relationOf, holderByCell }) {
  const holders = new Set(holderByCell.values());
  if (holders.size === 0) return [];
  const nationalityId = await findTitularNationalityId(simulationId, stateId);
  if (!nationalityId) return [];
  const titular = await loadStateNationalityMap(simulationId);
  const rows = await all(
    `SELECT id, name, is_confederation, is_un_entity FROM simulation_states
     WHERE simulation_id = ? AND id != ? AND absorbed_into_state_id IS NULL;`,
    [simulationId, stateId]
  );
  const memberships = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );
  const members = new Set(memberships.map((row) => Number(row.member_state_id)));
  return rows
    .filter((row) => {
      const id = Number(row.id);
      if (Number(row.is_un_entity) === 1 || Number(row.is_confederation) === 1 || members.has(id)) return false;
      return holders.has(id) && Number(titular.get(id)) === Number(nationalityId);
    })
    .map((row) => ({ stateId: Number(row.id), name: row.name, relation: relationOf(stateId, Number(row.id)) }));
}

export { listKinStandaloneStates };
