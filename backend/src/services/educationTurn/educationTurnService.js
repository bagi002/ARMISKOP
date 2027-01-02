import { createRandom } from '../../../../shared/map/prng.js';
import { resolveGdpPerCapita } from '../../../../shared/economy/index.js';
import { resolveFactoryJobs } from '../../../../shared/economy/employmentPolicy.js';
import { isEngineerRetiring, resolveWorldGdpPerCapita, resolveWorldKnowledgeAverage } from '../../../../shared/education/index.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { listSimulationCities, listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import {
  deleteEngineers,
  listSimulationEngineers,
  updateEngineerState
} from '../../repositories/simulationEngineerRepository.js';
import { releaseDiplomat } from '../../repositories/embassy/embassyLifecycleRepository.js';
import { insertMinisterRetirementNotices } from '../../repositories/government/ministerRetirementRepository.js';
import { listDiplomats, loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { listStateNamesById } from '../../repositories/simulationEconomyReadRepository.js';
import { computeKnowledgeByState } from '../education/knowledgeIndexService.js';
import { applyEngineerPerkChoices } from './turnEngineerPerks.js';
import { createEducationStats, writeEducationStats } from './turnEducationStats.js';
import { applyEngineerExperience, applyEngineerMarket } from './turnEngineerMarket.js';
import { chargeAndDecayUniversities, graduateEngineers } from './turnUniversities.js';
import { applyPerkExperience, buildEmigrationFactors, prepareGovernmentTurn, vacateRetiringPosts } from './turnGovernment.js';

// Fabrike za trziste inzenjera: drzava koja drzi grad, nivo, popunjenost posle obracuna poteza i okupacija.
function buildMarketFactories(factories, cityById, map) {
  return factories.flatMap((factory) => {
    const city = cityById.get(factory.cityId);
    if (!city) return [];
    const jobs = resolveFactoryJobs(factory);
    return [{
      id: factory.id,
      name: factory.name,
      cityId: city.id,
      stateId: city.stateId,
      level: factory.level,
      staffingPercent: jobs > 0 ? Math.min(100, (factory.lastWorkers / jobs) * 100) : 0,
      isOccupied: isCityOccupied(map, city)
    }];
  });
}

// BDP po stanovniku iz bruto prihoda poteza (turnIncomes), trenutnog broja stanovnika i indeksa znanja drzava.
function buildMigrationStates(turnIncomes, cities, stateNames, knowledgeByState = new Map()) {
  const population = new Map();
  cities.forEach((city) => population.set(city.stateId, (population.get(city.stateId) ?? 0) + city.population));
  const states = [...(turnIncomes?.values() ?? [])]
    .filter((entry) => !entry.isConfederation && (population.get(entry.stateId) ?? 0) > 0)
    .map((entry) => ({
      id: entry.stateId,
      name: stateNames.get(entry.stateId) ?? '',
      turnIncome: entry.grossIncome,
      population: population.get(entry.stateId),
      gdpPerCapita: resolveGdpPerCapita(entry.grossIncome, population.get(entry.stateId)),
      knowledgeIndex: knowledgeByState.get(entry.stateId)?.index ?? 0
    }));
  return {
    states,
    worldGdpPerCapita: resolveWorldGdpPerCapita(states),
    worldKnowledge: resolveWorldKnowledgeAverage(states.map((state) => state.knowledgeIndex))
  };
}

async function retireDiplomats(simulationId, retiring, turnNumber) {
  const ids = new Set(retiring.map((engineer) => engineer.id));
  for (const diplomat of await listDiplomats(simulationId)) {
    if (ids.has(diplomat.engineer.id)) await releaseDiplomat(simulationId, diplomat, turnNumber, 'penzija');
  }
}

// Obrazovanje u potezu (posle prihoda fabrika): odrzavanje i pad XP-a univerziteta, penzija (brisanje),
// diplomci, krug zaposljavanja, seljenje i iskustvo inzenjera; zbir po drzavi za statistiku i hroniku.
async function applyTurnEducationMutations(simulationId, turnNumber, turnIncomes = null) {
  const universities = await listSimulationUniversities(simulationId);
  const existing = await listSimulationEngineers(simulationId);
  if (universities.length === 0 && existing.length === 0) return;

  const map = await findSimulationMap(simulationId);
  const cities = await listSimulationCities(simulationId);
  const cityById = new Map(cities.map((city) => [city.id, city]));
  const random = createRandom(`education:${simulationId}:${turnNumber}`);
  const stats = createEducationStats();
  const { postByEngineerId, stateByEngineerId, bonusMap } = await prepareGovernmentTurn(simulationId);

  const operating = await chargeAndDecayUniversities(universities, cityById, map, stats, bonusMap);
  const retiring = existing.filter((engineer) => isEngineerRetiring(engineer.graduatedTurn, turnNumber));
  retiring.forEach((engineer) => stats.add(engineer.workStateId, 'retirements'));
  const vacated = await vacateRetiringPosts(retiring, postByEngineerId, stateByEngineerId);
  await insertMinisterRetirementNotices(simulationId, turnNumber, vacated);
  await retireDiplomats(simulationId, retiring, turnNumber);
  await deleteEngineers(retiring.map((engineer) => engineer.id));
  const retiringIds = new Set(retiring.map((engineer) => engineer.id));
  const nationalityByState = await loadStateNationalityMap(simulationId);
  const graduates = await graduateEngineers(simulationId, operating, turnNumber, random, stats, bonusMap, nationalityByState);
  const engineers = [...existing.filter((engineer) => !retiringIds.has(engineer.id)), ...graduates];
  // Clanovi vlade i diplomate (REQ-SW-653) nisu na trzistu rada, ne sele se i ne rade u fabrikama.
  const diplomatIds = await loadDiplomatEngineerIds(simulationId);
  const marketEngineers = engineers.filter((engineer) => !postByEngineerId.has(engineer.id) && !diplomatIds.has(engineer.id));

  const factories = buildMarketFactories(await listSimulationFactories(simulationId), cityById, map);
  const knowledgeByState = computeKnowledgeByState({ universities, engineers, cityById, map });
  const { states, worldGdpPerCapita, worldKnowledge } = buildMigrationStates(turnIncomes, cities, await listStateNamesById(simulationId), knowledgeByState);
  const confederationOf = await loadConfederationOfMembers(simulationId);
  applyEngineerMarket({
    engineers: marketEngineers, factories, states, worldGdpPerCapita, worldKnowledge, turnNumber, random, stats,
    emigrationFactors: buildEmigrationFactors(bonusMap),
    nationalityOfState: (stateId) => nationalityByState.get(Number(stateId)) ?? null,
    scopeOf: (stateId) => confederationOf.get(Number(stateId)) ?? Number(stateId)
  });
  applyEngineerExperience(marketEngineers, new Map(factories.map((factory) => [factory.id, factory])), turnNumber);
  applyPerkExperience(engineers, postByEngineerId, turnNumber, diplomatIds);
  applyEngineerPerkChoices({
    engineers: marketEngineers, factories, turnNumber, random: createRandom(`perks:${simulationId}:${turnNumber}`)
  });

  for (const engineer of engineers) await updateEngineerState(engineer);
  await writeEducationStats(simulationId, turnNumber, stats, engineers);
}

export { applyTurnEducationMutations, buildMarketFactories, buildMigrationStates };
