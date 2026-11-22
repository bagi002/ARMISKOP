import { all } from '../../config/database.js';
import { mergeNationalityRows, presentNationalities } from '../../models/simulationNationalityModel.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listStateNationalities } from '../../repositories/simulationCityNationalityRepository.js';

// Gradovi koje drzava "drzi" za etnicki sastav: clanice KF ili sama drzava (REQ-SW-211 / REQ-SW-647).
async function resolveNationalityOwnerIds(simulationId, stateId, isConfederation) {
  if (!isConfederation) return [Number(stateId)];
  const rows = await all(
    `SELECT member_state_id AS id FROM simulation_confederation_members
      WHERE simulation_id = ? AND confederation_state_id = ?
      ORDER BY member_state_id ASC;`,
    [simulationId, stateId]
  );
  const memberIds = rows.map((row) => Number(row.id));
  return memberIds.length ? memberIds : [Number(stateId)];
}

// Javni nacionalni sastav stanovnistva drzave (isti oblik kao economy.nationalities).
async function loadStateNationalitySummary(simulationId, stateId, { isConfederation = false } = {}) {
  const ownerIds = await resolveNationalityOwnerIds(simulationId, stateId, isConfederation);
  const rowLists = await Promise.all(ownerIds.map((ownerId) => listStateNationalities(simulationId, ownerId)));
  const titular = await loadStateNationalityMap(simulationId);
  const homes = [Number(stateId), ...ownerIds].map((id) => titular.get(id)).filter(Boolean);
  return presentNationalities(mergeNationalityRows(rowLists), homes);
}

export { loadStateNationalitySummary, resolveNationalityOwnerIds };
