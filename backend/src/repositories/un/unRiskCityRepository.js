import { all } from '../../config/database.js';
import { resolveNationalShare, UPRISING_NATIONAL_SHARE } from '../../../../shared/economy/index.js';
import { loadRelationLookup } from '../diplomacy/relationRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';

// Rizik ustanka za UN zarista (REQ-SW-818): manjina od bar 35% cija maticna drzava je u losem odnosu sa drzavom grada.
const HOSTILE_KIN_RELATION = -20;

function kinStatesByNationality(titular, unIds) {
  const byNationality = new Map();
  titular.forEach((nationalityId, stateId) => {
    if (unIds.has(stateId)) return;
    if (!byNationality.has(nationalityId)) byNationality.set(nationalityId, []);
    byNationality.get(nationalityId).push(stateId);
  });
  return byNationality;
}

function selectRiskCities({ cities, compositions, titular, relationOf, unIds }) {
  const kinStates = kinStatesByNationality(titular, unIds);
  return cities.flatMap((city) => {
    const composition = compositions.get(city.id);
    if (!composition) return [];
    const ownNationality = titular.get(city.stateId);
    const risks = [...composition.keys()].filter((nationalityId) => nationalityId !== ownNationality).flatMap((nationalityId) => {
      const share = resolveNationalShare(composition, nationalityId);
      if (share < UPRISING_NATIONAL_SHARE) return [];
      const hostileKin = (kinStates.get(nationalityId) ?? [])
        .filter((kinId) => kinId !== city.stateId && relationOf(kinId, city.stateId) <= HOSTILE_KIN_RELATION);
      return hostileKin.length ? [{ cityId: city.id, label: city.name, sharePercent: share * 100, kinStateId: hostileKin[0] }] : [];
    });
    return risks.sort((left, right) => right.sharePercent - left.sharePercent).slice(0, 1);
  });
}

async function loadUnRiskCities(simulationId) {
  const cityRows = await all('SELECT id, name, state_id FROM simulation_cities WHERE simulation_id = ? AND map_cell IS NOT NULL;', [simulationId]);
  const unRows = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 1;', [simulationId]);
  return selectRiskCities({
    cities: cityRows.map((row) => ({ id: Number(row.id), name: row.name, stateId: Number(row.state_id) })),
    compositions: await loadCityCompositions(simulationId),
    titular: await loadStateNationalityMap(simulationId),
    relationOf: await loadRelationLookup(simulationId),
    unIds: new Set(unRows.map((row) => Number(row.id)))
  });
}

export { loadUnRiskCities, selectRiskCities };
