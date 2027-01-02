import { pickDefaultDevelopmentCompanyName } from '../../../../shared/economy/index.js';
import {
  insertDevelopmentCompany,
  listDevelopmentCompanies,
  listDevelopmentCompanyNames,
  updateDevelopmentCompanyXp
} from '../../repositories/developmentCompanyRepository.js';
import { findSimulationCity } from '../../repositories/simulationCityRepository.js';

// Izvršenje plana ministra industrije za razvojne kompanije (REQ-SW-1639); plaćanje radi zajednički izvršilac.
async function runDevelopmentAction(simulationId, action, turnNumber) {
  if (action.type === 'build_development') {
    const inCity = (await listDevelopmentCompanies(simulationId)).filter((company) => company.cityId === action.cityId).length;
    const name = pickDefaultDevelopmentCompanyName(
      action.typeKey, inCity, await listDevelopmentCompanyNames(simulationId),
      (await findSimulationCity(simulationId, action.cityId))?.stateName
    );
    action.companyId = await insertDevelopmentCompany(simulationId, action.cityId, { typeKey: action.typeKey, name, turnNumber });
    action.factoryName = name;
    return;
  }
  const company = (await listDevelopmentCompanies(simulationId)).find((entry) => entry.id === action.companyId);
  if (company) await updateDevelopmentCompanyXp(company.id, company.xp + action.xp);
}

export { runDevelopmentAction };
