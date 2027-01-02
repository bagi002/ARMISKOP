import { resolveDevelopmentCompanySeats, resolveDevelopmentEngineerIncome } from '../../economy/developmentCompanyPolicy.js';
import { findDevelopmentCompanyType } from '../../economy/developmentCompanyCatalog.js';
import { resolveCompanyPerkFactor } from '../engineerPerkEffects.js';
import { createPlace } from './workplaceModel.js';

// Razvojna kompanija kao radno mjesto (REQ-SW-1637): zarada je prihod koji bi baš taj inženjer donio.
const DEVELOPMENT_TYPE = 'development';

function estimateDevelopmentEarnings({ place, engineer }) {
  return resolveDevelopmentEngineerIncome({
    typeKey: place.data.typeKey, companyLevel: place.level, engineerLevel: engineer.level,
    profession: engineer.profession, computing: place.data.computing, networkShare: place.data.networkShare
  }) * resolveCompanyPerkFactor(engineer);
}

const developmentWorkplaceType = Object.freeze({ type: DEVELOPMENT_TYPE, preference: 'development', estimateEarnings: estimateDevelopmentEarnings });

// companies: [{ id, name, typeKey, cityId, stateId, level, isOccupied }]; computingOf(stateId) daje množilac računarstva.
function createDevelopmentPlaces(companies, computingOf = () => 1) {
  return companies.map((company) => createPlace({
    ...company, type: DEVELOPMENT_TYPE, capacity: resolveDevelopmentCompanySeats(company.level),
    profession: findDevelopmentCompanyType(company.typeKey)?.profession ?? null,
    data: { typeKey: company.typeKey, computing: computingOf(company.stateId), networkShare: company.networkShare }
  }));
}

export { DEVELOPMENT_TYPE, createDevelopmentPlaces, developmentWorkplaceType, estimateDevelopmentEarnings };
