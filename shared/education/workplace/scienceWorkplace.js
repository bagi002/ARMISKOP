import { resolvePointValue } from '../../science/branchValuePolicy.js';
import { resolveResearchPoints } from '../../science/scienceCenterPolicy.js';
import { resolveProfessionFactor } from '../engineerTraits.js';
import { resolveResearcherPoints } from '../engineerPerkEffects.js';
import { createPlace } from './workplaceModel.js';

// Naučni centar kao radno mjesto (REQ-SW-1621): 3 mjesta po nivou, struka je grana koju istražuje, a zarada je
// ono što državi vrijede poeni koje bi baš taj inženjer dao.
const SCIENCE_TYPE = 'science';

function estimateScienceEarnings({ place, engineer }) {
  const research = resolveResearchPoints(engineer.level, resolveProfessionFactor(place.profession, engineer.profession));
  return resolveResearcherPoints(engineer, research) * resolvePointValue(place.data);
}

const scienceWorkplaceType = Object.freeze({ type: SCIENCE_TYPE, preference: 'science', estimateEarnings: estimateScienceEarnings });

// center: { id, name, cityId, stateId, level, places, branch, isOccupied }; data: ulaz za resolvePointValue.
function createSciencePlace(center, data) {
  return createPlace({
    type: SCIENCE_TYPE, id: center.id, name: center.name, cityId: center.cityId, stateId: center.stateId, level: center.level,
    capacity: center.places, profession: center.branch, isOccupied: center.isOccupied, data: { ...data, branch: center.branch }
  });
}

export { SCIENCE_TYPE, createSciencePlace, estimateScienceEarnings, scienceWorkplaceType };
