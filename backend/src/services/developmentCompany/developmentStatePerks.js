// Koristi razvojnih kompanija koje važe za državu (REQ-SW-1724): jeftinija modernizacija i razvoj novog naoružanja.
// Broje se kompanije u neokupiranim gradovima države; konfederacija i članice ih dijele kao i tehnologiju.
import { combineDevelopmentSaving, resolveDevelopmentPerkShare } from '../../../../shared/economy/index.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';
import { loadTechnologyEffects, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { findSimulationMapForEconomy } from '../../repositories/simulationMapRepository.js';

async function loadOwnerCompanies(simulationId, stateId) {
  const companies = await listDevelopmentCompanies(simulationId);
  if (companies.length === 0) return [];
  const ownerOf = await loadTechnologyOwners(simulationId);
  const map = await findSimulationMapForEconomy(simulationId);
  const cities = new Set((await listSimulationCities(simulationId))
    .filter((city) => ownerOf(city.stateId) === ownerOf(stateId) && !isCityOccupied(map, city))
    .map((city) => city.id));
  return companies.filter((company) => cities.has(company.cityId));
}

// Množilac cijene modernizacije: vojna tehnika države i vojnotehnički biroi, uz zajedničku granicu.
async function loadModernizationCostFactor(simulationId, stateId) {
  const { armyCostFactor } = (await loadTechnologyEffects(simulationId))(stateId);
  const share = resolveDevelopmentPerkShare('weapon_modernization', await loadOwnerCompanies(simulationId, stateId));
  return combineDevelopmentSaving('weapon_modernization', armyCostFactor, share);
}

// Množilac troška razvoja novog modela naručenog tenderom države (zavodi za raketnu tehniku).
async function loadWeaponDevelopmentCostFactor(simulationId, stateId) {
  const share = resolveDevelopmentPerkShare('weapon_design', await loadOwnerCompanies(simulationId, stateId));
  return combineDevelopmentSaving('weapon_design', 1, share);
}

export { loadModernizationCostFactor, loadWeaponDevelopmentCostFactor };
