import { resolveBirthShareInvestmentCost } from '../../../../shared/economy/index.js';
import {
  NATION_GROWTH, NATION_GROWTH_GOAL, findDirectiveOption, resolveNationGrowth
} from '../../../../shared/government/index.js';
import { listMandateReports } from '../../repositories/government/mandateReportRepository.js';
import { listHeldCityNationShares, listTakenCityIds } from '../../repositories/nationality/nationGrowthRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { isAiControlledState } from '../multiplayer/aiStateControl.js';

// Cilj vecine svoje nacije (REQ-SW-934, Issue #423), izveden iz sastava gradova bez upisa u bazu.

// Histereza: cilj je vec trajao ako ga nosi posljednji izvjestaj ministra infrastrukture.
async function wasActiveLastTurn(stateId) {
  const [report] = await listMandateReports(stateId, findDirectiveOption('infrastructure').key, 1);
  return [...(report?.actions ?? []), ...(report?.skipped ?? [])].some((entry) => entry.goal === NATION_GROWTH_GOAL);
}

// { sharePercent, intensity, potShare, budgetPoints, atWar, isAi, remainingCost, birthById, takenIds } ili null.
async function loadNationGrowth(simulationId, stateIdValue) {
  const stateId = Number(stateIdValue);
  const cities = await listHeldCityNationShares(simulationId, stateId);
  const ownPopulation = cities.reduce((sum, city) => sum + city.own, 0);
  const totalPopulation = cities.reduce((sum, city) => sum + city.total, 0);
  if (totalPopulation <= 0 || ownPopulation * 100 >= totalPopulation * NATION_GROWTH.stopPercent) return null;
  const wasActive = ownPopulation * 100 >= totalPopulation * NATION_GROWTH.startPercent && await wasActiveLastTurn(stateId);
  const atWar = (await listActiveWarSides(simulationId)).some(({ sides }) => sides.A.includes(stateId) || sides.B.includes(stateId));
  const nation = resolveNationGrowth({ ownPopulation, totalPopulation, wasActive, atWar });
  if (!nation) return null;
  return {
    ...nation,
    isAi: await isAiControlledState(simulationId, stateId),
    remainingCost: cities.reduce((sum, city) => sum + resolveBirthShareInvestmentCost(city.birthPercent, city.population, 100), 0),
    birthById: new Map(cities.map((city) => [city.id, city.birthPercent])),
    takenIds: await listTakenCityIds(simulationId, stateId)
  };
}

// Dopuna ulaza ministra infrastrukture; bez cilja ulaz ostaje isti.
function withNationInput(input, nation) {
  if (!nation) return input;
  const { birthById, takenIds, remainingCost: _cost, ...summary } = nation;
  return {
    ...input,
    nation: summary,
    cities: input.cities.map((city) => (birthById.has(city.id)
      ? { ...city, birthPercent: birthById.get(city.id), isTaken: city.isOccupied || takenIds.has(city.id) }
      : city))
  };
}

// Samo za prikaz (kao REQ-SW-926): zadnji po prioritetu, pa ne mijenja ostale ciljeve.
function withNationGoal(goals, stateId, nation) {
  if (!nation) return goals;
  return [...goals, {
    id: `nation-${stateId}`, stateId, kind: 'grow_nation', label: `${NATION_GROWTH.label} (sada ${nation.sharePercent.toFixed(1)}%)`,
    priority: Math.max(0, ...goals.map((goal) => Number(goal.priority) || 0)) + 1, params: {}, status: 'active'
  }];
}

export { loadNationGrowth, withNationGoal, withNationInput };
