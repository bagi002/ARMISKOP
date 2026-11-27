import { resolveNationalShare } from '../../../../shared/economy/index.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';

// Gerilski dio svijeta generala (REQ-SW-701): null kada drzava nije vlada u egzilu sa jurisdikcijom.
async function loadGuerrillaWorld(simulationId, stateId, relations, cityRows) {
  const hostStateId = Number(relations.guerrillaHosts?.[String(stateId)]?.[0] ?? NaN);
  if (!Number.isInteger(hostStateId)) return null;
  const [compositions, nationalities] = await Promise.all([loadCityCompositions(simulationId), loadStateNationalityMap(simulationId)]);
  const nationalityId = nationalities.get(Number(stateId));
  const kinShareByCity = new Map(cityRows.map((city) => [
    Number(city.id), resolveNationalShare(compositions.get(Number(city.id)), nationalityId)
  ]));
  const refugeStates = new Set((relations.passage?.[String(stateId)] ?? []).map(Number));
  return { hostStateId, refugeStates, kinShareByCity };
}

export { loadGuerrillaWorld };
