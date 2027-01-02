import { createFactoryPlaces } from '../../../../shared/education/workplace/factoryWorkplace.js';
import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { resolveWorkplaceValue } from '../../../../shared/government/workplaceValuePolicy.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadSimulationGovernmentBonuses, bonusesOf } from '../../repositories/simulationGovernmentBonusRepository.js';
import { listPresentedCities } from '../simulationEconomyService.js';

// Radna mjesta partije sa ljudima koji su na njima; isti ulaz kao tržište inženjera.
async function loadWorkBoard(simulationId) {
  const cities = await listPresentedCities(simulationId);
  const bonusMap = await loadSimulationGovernmentBonuses(simulationId);
  const factories = cities.flatMap((city) => city.factories.map((factory) => ({
    ...factory, cityId: city.id, stateId: Number(city.stateId), isOccupied: Boolean(city.isOccupied)
  })));
  const bonuses = new Map(factories.map((factory) => [factory.stateId, bonusesOf(bonusMap, factory.stateId)]));
  const places = createFactoryPlaces(factories, new Map(cities.map((city) => [city.id, city])), bonuses);
  const sums = new Map(factories.map((factory) => [factory.id, factory.engineerEffects?.levelSums ?? {}]));
  const byKey = new Map(places.map((place) => [place.key, place]));
  return { places: byKey, levelSumsOf: (key) => sums.get(byKey.get(key)?.id) ?? {} };
}

// Šta svaki kandidat za vladu donosi na sadašnjem mjestu (REQ-SW-308, REQ-SW-1669).
async function withWorkValues(simulationId, engineers) {
  if (!engineers.some((engineer) => placeKeyOf(engineer))) return engineers;
  const board = await cachedInPhase(`workBoard:${simulationId}`, () => loadWorkBoard(simulationId));
  return engineers.map((engineer) => ({ ...engineer, workValue: resolveWorkplaceValue(engineer, board) }));
}

export { withWorkValues };
