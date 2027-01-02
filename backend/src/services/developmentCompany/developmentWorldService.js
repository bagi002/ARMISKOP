import { presentDevelopmentCompany } from '../../models/developmentCompanyModel.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';
import { findSimulationTurnNumber, listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { withConfederationFilterStates } from '../../repositories/simulationConfederationFilterRepository.js';
import { listStateLabels } from '../../repositories/simulationEducationStatsRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadComputingFactors } from './computingFactors.js';

// Sve razvojne kompanije svijeta sa gradom, državom, mjestima i prihodom po potezu (REQ-SW-1744).
async function getSimulationDevelopmentCompaniesRecord(simulationIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const map = await findSimulationMap(simulation.id);
  const cityById = new Map((await listSimulationCities(simulation.id)).map((city) => [city.id, city]));
  const stateById = new Map((await listStateLabels(simulation.id)).map((state) => [state.id, state]));
  const computing = await loadComputingFactors(simulation.id);
  const companies = (await listDevelopmentCompanies(simulation.id)).filter((company) => cityById.has(company.cityId)).map((company) => {
    const city = cityById.get(company.cityId);
    const state = stateById.get(city.stateId);
    const isOccupied = isCityOccupied(map, city);
    return {
      ...presentDevelopmentCompany(company, { computing: computing.get(city.stateId), isOccupied }),
      cityName: city.name,
      stateId: city.stateId,
      stateName: state?.name ?? '',
      stateColor: state?.color ?? null,
      isOccupied
    };
  });
  const stateIds = new Set(companies.map((company) => company.stateId));
  return {
    simulation,
    turnNumber: await findSimulationTurnNumber(simulation.id),
    states: await withConfederationFilterStates(simulation.id, [...stateById.values()].filter((state) => stateIds.has(state.id))),
    companies
  };
}

export { getSimulationDevelopmentCompaniesRecord };
