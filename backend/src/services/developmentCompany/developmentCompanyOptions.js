import { findTechnologyBranch } from '../../../../shared/science/technologyPolicy.js';
import {
  DEVELOPMENT_COMPANY_TYPES,
  DEVELOPMENT_PERKS,
  isDevelopmentCompanyTypeUnlocked,
  pickDefaultDevelopmentCompanyName,
  resolveDevelopmentCompanyBuildCost
} from '../../../../shared/economy/index.js';
import { listDevelopmentCompanyNames } from '../../repositories/developmentCompanyRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { loadTechnologyLevels } from '../science/technologyChanges.js';

// Šta se u gradu može otvoriti (REQ-SW-1635): samo uz univerzitet; cijena raste sa brojem kompanija u gradu.
async function buildDevelopmentCompanyOptions(simulationId, city, presented) {
  const hasUniversity = (await listSimulationUniversities(simulationId)).some((university) => university.cityId === city.id);
  const count = presented.developmentCompanies.length;
  const names = await listDevelopmentCompanyNames(simulationId);
  const techLevels = await loadTechnologyLevels(simulationId, city.stateId);
  return {
    canOpen: hasUniversity && !presented.isOccupied,
    hasUniversity,
    types: DEVELOPMENT_COMPANY_TYPES.map((type) => ({
      key: type.key,
      label: type.label,
      profession: type.profession,
      baseIncome: type.baseIncome,
      buildCost: resolveDevelopmentCompanyBuildCost(type.key, count),
      isUnlocked: isDevelopmentCompanyTypeUnlocked(type, techLevels),
      unlock: type.unlock,
      unlockLabel: type.unlock ? findTechnologyBranch(type.unlock.branch).label : null,
      currentLevel: type.unlock ? techLevels[type.unlock.branch] ?? 0 : null,
      perk: type.perk ? { label: DEVELOPMENT_PERKS[type.perk].label, ...DEVELOPMENT_PERKS[type.perk] } : null,
      suggestedName: pickDefaultDevelopmentCompanyName(type.key, count, names, city.stateName)
    }))
  };
}

export { buildDevelopmentCompanyOptions };
