import { resolveNeededSkillWeights, resolveRationalizationFactor } from '../../../../shared/government/index.js';
import { GUIDED_WEIGHT_TOLERANCE, UNIVERSITY_CONTROL, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { countStateFactories, loadStateSkillLevels, loadUniversityGuidanceTargets } from '../../repositories/education/educationFocusRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadStateLaborMarket } from '../government/ministryPlannerInput.js';

// Cilj tezina ministra obrazovanja drzave (REQ-SW-452 / REQ-SW-522): potrebe fabrika svih drzava koje vlada pokriva.
async function resolveEducationTarget(simulationId, stateId, params) {
  const coveredStateIds = [...await loadGovernmentWorkStateIds(simulationId, stateId)];
  const levels = await loadStateSkillLevels(simulationId, coveredStateIds, params.includeUnemployed);
  const factoryCount = await countStateFactories(simulationId, coveredStateIds);
  const labor = await loadStateLaborMarket(simulationId, stateId);
  const rationalizationFactor = resolveRationalizationFactor(labor, params.rationalizationUnemploymentPercent ?? 5);
  const target = resolveNeededSkillWeights(levels, factoryCount, params, { rationalizationFactor });
  return { coveredStateIds, target, factoryCount, labor, rationalizationFactor };
}

// Smjernice KF za univerzitete republike pod "guided" (REQ-SW-814, #252): trenutni cilj ministra obrazovanja KF
// i dozvoljeno odstupanje; null za drzavu van KF i za druge nivoe upravljanja. Kad ministar KF ne usmjerava sam,
// `targets` nosi smjernice koje je igrac KF zadao pojedinim univerzitetima (REQ-SW-1505).
async function loadUniversityGuidance(simulationId, memberStateId) {
  const rules = await findMemberRules(simulationId, memberStateId);
  if (!rules || resolveUniversityControl(rules) !== UNIVERSITY_CONTROL.GUIDED) return null;
  const { params, enabled } = await loadMandateOptionState(rules.confederationStateId, 'education.focus');
  const { target } = await resolveEducationTarget(simulationId, rules.confederationStateId, params);
  const targets = enabled ? {} : await loadUniversityGuidanceTargets(simulationId, memberStateId, rules.confederationStateId);
  return { target, tolerance: GUIDED_WEIGHT_TOLERANCE, targets, isMinisterSteering: Boolean(enabled) };
}

export { loadUniversityGuidance, resolveEducationTarget };
