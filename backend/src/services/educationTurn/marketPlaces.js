import { createFactoryPlaces } from '../../../../shared/education/index.js';
import { createDevelopmentPlaces } from '../../../../shared/education/workplace/developmentWorkplace.js';
import { resolveFactoryEngineerSeats, withFactoryAutomation } from '../../../../shared/economy/index.js';
import { loadComputingFactors } from '../developmentCompany/computingFactors.js';
import { loadSciencePlaces } from '../science/sciencePlaces.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';
import { findSeatTransitionStart } from '../../repositories/engineerSeatTransitionRepository.js';
import { findSimulationTurnNumber, listSimulationFactories } from '../../repositories/simulationCityRepository.js';

// Država koja drži grad i okupacija, isto za sve vrste mjesta.
function locate(entries, cityById, map) {
  return entries.flatMap((entry) => {
    const city = cityById.get(entry.cityId);
    return city ? [{ ...entry, cityId: city.id, stateId: city.stateId, isOccupied: isCityOccupied(map, city) }] : [];
  });
}

function buildFactoryPlaces({ factories, companies, cityById, map, bonusMap, engineers, seats }) {
  const occupied = new Map();
  engineers.forEach((engineer) => occupied.set(engineer.factoryId, (occupied.get(engineer.factoryId) ?? 0) + 1));
  const picked = factories.map(({ id, name, cityId, level, xp, energyDecayFactor }) => ({ id, name, cityId, level, xp, energyDecayFactor }));
  // Automatizacija grada mijenja koliko fabrika donosi po radniku, pa i zaradu inženjera (REQ-SW-1721).
  const known = locate(picked, cityById, map).map((factory) => (factory.isOccupied
    ? factory : withFactoryAutomation([factory], companies.filter((company) => company.cityId === factory.cityId))[0]));
  // Limit fabrike (REQ-SW-1636): popunjeno mjesto se ne nudi, a višak poslije prelaza traži novo.
  return createFactoryPlaces(known, cityById, bonusMap).map((place) => ({
    ...place,
    capacity: resolveFactoryEngineerSeats({ level: place.level, occupied: occupied.get(place.id) ?? 0, ...seats })
  }));
}

// Radna mjesta za tržište inženjera (REQ-SW-1592): fabrike, razvojne kompanije i naučni centri.
async function buildMarketPlaces({ simulationId, cityById, map, engineers, bonusMap = new Map() }) {
  const seats = {
    startTurn: await findSeatTransitionStart(simulationId),
    turnNumber: await findSimulationTurnNumber(simulationId)
  };
  const factories = await listSimulationFactories(simulationId);
  const companies = locate(await listDevelopmentCompanies(simulationId), cityById, map);
  const computing = await loadComputingFactors(simulationId);
  return [
    ...buildFactoryPlaces({ factories, companies, cityById, map, bonusMap, engineers, seats }),
    ...createDevelopmentPlaces(companies, (stateId) => computing.get(Number(stateId)) ?? 1),
    ...await loadSciencePlaces(simulationId)
  ];
}

export { buildMarketPlaces };
