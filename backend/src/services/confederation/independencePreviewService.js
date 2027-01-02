import { planMembershipRepatriation } from '../../../../shared/education/engineerRepatriationPolicy.js';
import {
  TECHNOLOGY_BRANCHES, TECHNOLOGY_DECAY_RATE, resolvePointsForProgress, resolveResearchPoints, resolveTechnologyLevel,
  resolveTechnologyProgress
} from '../../../../shared/science/index.js';
import { findConfederationOfState, loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadScienceContext } from '../science/scienceContext.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError } from '../warErrors.js';
import { loadNamedState } from './independenceServiceShared.js';

const REFERENCE_RESEARCHER_LEVEL = 6;

// Šta članica nosi i gubi ako sada izađe (REQ-SW-1687). Ništa ne upisuje; isti računi kao pri stvarnom izlasku.
async function getIndependencePreview(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const republic = await loadNamedState(simulation.id, stateId);
  const confederation = await findConfederationOfState(simulation.id, stateId);
  if (!confederation) throw conflictError('Država nije članica konfederacije.', 'not_a_member');

  const science = await loadScienceContext(simulation.id);
  const confederationOf = await loadConfederationOfMembers(simulation.id);
  const moves = planMembershipRepatriation(await listSimulationEngineers(simulation.id), {
    previousScopeOf: (id) => confederationOf.get(id) ?? id,
    scopeOf: (id) => (id === stateId ? id : confederationOf.get(id) ?? id),
    turnNumber: await findSimulationTurnNumber(simulation.id)
  });
  const gone = new Set(moves.map((move) => move.engineerId));

  const cityById = new Map(science.cities.map((city) => [city.id, city]));
  const inScope = (cityStateId) => science.ownerOf(cityStateId) === confederation.id;
  const own = (entry) => cityById.get(entry.cityId)?.stateId === stateId;
  const split = (entries) => {
    const scoped = entries.filter((entry) => cityById.has(entry.cityId) && inScope(cityById.get(entry.cityId).stateId));
    const named = (entry) => ({ name: entry.name, cityName: cityById.get(entry.cityId).name, level: entry.level });
    return { keep: scoped.filter(own).map(named), lose: scoped.filter((entry) => !own(entry)).map(named) };
  };

  const populationNow = science.population.get(confederation.id) ?? 0;
  const population = science.cities.filter((city) => city.stateId === stateId).reduce((sum, city) => sum + city.population, 0);
  const ownCenters = science.centers.filter(own);
  const branches = TECHNOLOGY_BRANCHES.map(({ key, label, open }) => {
    const points = science.technology.get(confederation.id)?.[key]?.points ?? 0;
    const after = resolvePointsForProgress(resolveTechnologyProgress(points, populationNow), population);
    const researchers = ownCenters.filter((center) => center.branch === key)
      .flatMap((center) => center.researchers).filter((researcher) => !gone.has(researcher.id));
    return {
      key, label, open,
      level: resolveTechnologyLevel(after, population),
      // Koliko istraživača nivoa 6, u struci, treba da se napredak ne topi, i koliko ih članica ima.
      neededResearchers: Math.ceil((after * TECHNOLOGY_DECAY_RATE) / resolveResearchPoints(REFERENCE_RESEARCHER_LEVEL)),
      researchers: researchers.length
    };
  }).filter((branch) => branch.open || branch.level > 0);

  return {
    stateId,
    stateName: republic.name,
    confederationName: confederation.name,
    branches,
    centers: split(science.centers),
    companies: split(await listDevelopmentCompanies(simulation.id)),
    engineers: {
      returning: moves.filter((move) => move.toStateId === stateId).length,
      leaving: moves.filter((move) => move.fromStateId === stateId).length
    }
  };
}

export { getIndependencePreview };
