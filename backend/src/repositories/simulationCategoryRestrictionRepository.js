import { buildCategoryRestrictions } from '../models/categoryRestrictionModel.js';
import { countStateWeapons } from './confederation/memberWeaponLimitRepository.js';
import { findMemberRules } from './confederation/confederationRulesRepository.js';
import { listActiveObligations } from './simulationPeaceObligationRepository.js';

async function loadCategoryRestrictionsForState(simulationId, stateId, unPolicy) {
  const [held, rules, obligations] = await Promise.all([
    countStateWeapons(simulationId, stateId),
    findMemberRules(simulationId, stateId),
    listActiveObligations(simulationId, 'arms_limitation')
  ]);
  const peaceObligations = obligations.filter((row) => Number(row.first_state_id) === Number(stateId));
  return buildCategoryRestrictions({ unPolicy, rules, peaceObligations, held });
}

export { loadCategoryRestrictionsForState };
