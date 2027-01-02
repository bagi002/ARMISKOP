import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { resolveWorkplaceValue } from '../../../../shared/government/workplaceValuePolicy.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { buildMarketPlaces } from '../educationTurn/marketPlaces.js';

// Zbir nivoa po vještini ljudi na svakom mjestu.
function sumLevels(engineers) {
  const sums = new Map();
  engineers.forEach((engineer) => {
    const key = placeKeyOf(engineer);
    if (!key) return;
    const own = sums.get(key) ?? {};
    own[engineer.skill] = (own[engineer.skill] ?? 0) + engineer.level;
    sums.set(key, own);
  });
  return sums;
}

// Radna mjesta partije, ista kao na tržištu inženjera, pa nova vrsta mjesta ulazi u račun čim uđe na tržište.
async function loadWorkBoard(simulationId) {
  const cities = await listSimulationCities(simulationId);
  const staff = await listSimulationEngineers(simulationId);
  const places = await buildMarketPlaces({
    simulationId, cityById: new Map(cities.map((city) => [city.id, city])), map: await findSimulationMap(simulationId),
    bonusMap: await loadSimulationGovernmentBonuses(simulationId), engineers: staff
  });
  const sums = sumLevels(staff);
  return { places: new Map(places.map((place) => [place.key, place])), levelSumsOf: (key) => sums.get(key) ?? {} };
}

// Šta svaki kandidat za vladu donosi na sadašnjem mjestu (REQ-SW-308, REQ-SW-1669).
async function withWorkValues(simulationId, engineers) {
  if (!engineers.some((engineer) => placeKeyOf(engineer))) return engineers;
  const board = await cachedInPhase(`workBoard:${simulationId}`, () => loadWorkBoard(simulationId));
  return engineers.map((engineer) => ({ ...engineer, workValue: resolveWorkplaceValue(engineer, board) }));
}

export { withWorkValues };
