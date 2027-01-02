import { resolveWorkplaceValue, summarizeLaborMarket, isLaborTight, DEFAULT_LABOR_TIGHT_PERCENT } from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listPresentedCities } from '../simulationEconomyService.js';

// Šta svaki kandidat za vladu donosi na sadašnjem mjestu (REQ-SW-308, REQ-SW-1669).
async function withWorkValues(simulationId, engineers) {
  if (!engineers.some((engineer) => engineer.factoryId != null)) return engineers;
  const cities = await cachedInPhase(`workCities:${simulationId}`, () => listPresentedCities(simulationId));
  const byState = new Map();
  cities.forEach((city) => {
    const list = byState.get(Number(city.stateId)) ?? [];
    list.push({ ...city, isOccupied: Boolean(city.isOccupied) });
    byState.set(Number(city.stateId), list);
  });
  const contexts = new Map([...byState].map(([stateId, list]) => [
    stateId, { cities: list, laborTight: isLaborTight(summarizeLaborMarket(list), DEFAULT_LABOR_TIGHT_PERCENT) }
  ]));
  return engineers.map((engineer) => {
    const context = contexts.get(Number(engineer.workStateId));
    return context ? { ...engineer, workValue: resolveWorkplaceValue(engineer, context) } : engineer;
  });
}

export { withWorkValues };
