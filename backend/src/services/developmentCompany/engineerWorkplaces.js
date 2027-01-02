import { placeKey } from '../../../../shared/education/workplace/workplaceModel.js';
import { DEVELOPMENT_TYPE } from '../../../../shared/education/workplace/developmentWorkplace.js';
import { findDevelopmentCompanyType } from '../../../../shared/economy/developmentCompanyCatalog.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';

// Mjesta van fabrika za prikaz inženjera: Map(ključ mjesta -> { name, level, cityId, cityName }).
async function loadDevelopmentWorkplaces(simulationId, cityById) {
  return new Map((await listDevelopmentCompanies(simulationId)).map((company) => [placeKey(DEVELOPMENT_TYPE, company.id), {
    id: company.id, name: company.name, level: company.level, typeKey: company.typeKey, engineers: company.engineers,
    profession: findDevelopmentCompanyType(company.typeKey)?.profession ?? null, cityId: company.cityId, cityName: cityById.get(company.cityId)?.name ?? null
  }]));
}

export { loadDevelopmentWorkplaces };
