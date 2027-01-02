import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { resolveFactoryEngineerSeats } from '../../../../shared/economy/index.js';
import { listDiplomats } from '../../repositories/embassy/embassyRepository.js';
import { findSeatTransitionStart } from '../../repositories/engineerSeatTransitionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { loadTechnologyLevels } from '../science/technologyChanges.js';
import { loadComputingFactors } from './computingFactors.js';

// Inženjeri koji čekaju posao (REQ-SW-1639): bez mjesta i oni preko limita fabrike. Nezaposleni države idu uz njen
// glavni (ili prvi) otvoreni grad, a višak uz grad svoje fabrike.
async function loadWaitingByCity(simulationId, presentedCities) {
  const taken = new Set([
    ...(await listSimulationGovernmentPosts(simulationId)).map((post) => post.engineer.id),
    ...(await listDiplomats(simulationId)).map((entry) => entry.engineer.id)
  ]);
  const seats = {
    startTurn: await findSeatTransitionStart(simulationId), turnNumber: await findSimulationTurnNumber(simulationId)
  };
  const byCity = new Map();
  const add = (cityId, engineers) => byCity.set(cityId, [...(byCity.get(cityId) ?? []), ...engineers]);
  const idle = (await listSimulationEngineers(simulationId)).filter((engineer) => !taken.has(engineer.id) && placeKeyOf(engineer) === null);
  const homeCity = new Map();
  [...presentedCities].filter((city) => !city.isOccupied).sort((left, right) => Number(right.isCapital) - Number(left.isCapital) || left.id - right.id)
    .forEach((city) => { if (!homeCity.has(Number(city.stateId))) homeCity.set(Number(city.stateId), city.id); });
  idle.forEach((engineer) => {
    const cityId = homeCity.get(engineer.workStateId);
    if (cityId !== undefined) add(cityId, [engineer]);
  });
  presentedCities.filter((city) => !city.isOccupied).forEach((city) => city.factories.forEach((factory) => {
    const engineers = factory.engineers ?? [];
    const limit = resolveFactoryEngineerSeats({ level: factory.level, occupied: engineers.length, ...seats });
    if (engineers.length > limit) add(city.id, engineers.slice(limit));
  }));
  return byCity;
}

// Dopunjuje gradove ulaza ministra industrije kompanijama, univerzitetom i inženjerima koji čekaju.
async function withDevelopmentInput(simulationId, presentedCities, cities) {
  const waiting = await loadWaitingByCity(simulationId, presentedCities);
  const universityCities = new Set((await listSimulationUniversities(simulationId)).map((university) => university.cityId));
  const computing = await loadComputingFactors(simulationId);
  const presentedById = new Map(presentedCities.map((city) => [city.id, city]));
  return Promise.all(cities.map(async (city) => ({
    ...city,
    hasUniversity: universityCities.has(city.id),
    computing: computing.get(Number(city.stateId)) ?? 1,
    techLevels: await loadTechnologyLevels(simulationId, city.stateId),
    developmentCompanies: (presentedById.get(city.id)?.developmentCompanies ?? []).map(({ id, name, typeKey, level, xp, engineers, networkShare }) => (
      { id, name, typeKey, level, xp, engineers, networkShare }
    )),
    waitingEngineers: waiting.get(city.id) ?? []
  })));
}

export { withDevelopmentInput };
