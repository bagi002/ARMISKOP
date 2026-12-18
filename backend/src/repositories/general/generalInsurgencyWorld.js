import { resolveNationalShare } from '../../../../shared/economy/index.js';
import { loadInsurgency } from '../exile/insurgencyRepository.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';

// Ustanicki dio svijeta generala (REQ-SW-882): null kada drzava nije ustanicka u aktivnom ratu iz ustanka.
async function loadInsurgencyWorld(simulationId, stateId, cityRows) {
  const insurgency = await loadInsurgency(simulationId, stateId);
  if (!insurgency.uprisingWarActive) return null;
  const [compositions, nationalities] = await Promise.all([loadCityCompositions(simulationId), loadStateNationalityMap(simulationId)]);
  const nationalityId = nationalities.get(Number(stateId));
  const kinShareByCity = new Map(cityRows.map((city) => [
    Number(city.id), resolveNationalShare(compositions.get(Number(city.id)), nationalityId)
  ]));
  return { targetStateId: insurgency.targetStateId, kinShareByCity };
}

export { loadInsurgencyWorld };
