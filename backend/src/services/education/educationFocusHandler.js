import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { describeLabor, resolveNeededSkillWeights, resolveRationalizationFactor, weightsDiffer } from '../../../../shared/government/index.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { UNIVERSITY_CONTROL, describeUniversityControl, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { planUniversityWeights } from './universityControlPlanner.js';
import { countStateFactories, listStateUniversities, loadStateSkillLevels } from '../../repositories/education/educationFocusRepository.js';
import { attempt } from '../general/generalReport.js';
import { loadStateLaborMarket } from '../government/ministryPlannerInput.js';
import { updateCityUniversity } from './universityActionService.js';

// Ministar obrazovanja: tezine vjestina univerziteta prema potrebama fabrika (REQ-SW-452) i trzistu rada (REQ-SW-522).
function describeWeights(weights) {
  return ENGINEER_SKILLS.map((skill) => `${skill.label} ${weights[skill.key]}`).join(', ');
}

async function loadControlOf(simulationId, stateIds) {
  const controls = new Map();
  for (const stateId of stateIds) controls.set(stateId, resolveUniversityControl(await findMemberRules(simulationId, stateId)));
  return controls;
}

async function planEducationFocus(world, params) {
  const ownRules = await findMemberRules(world.simulationId, world.stateId);
  // Republika pod upravom KF ne usmjerava svoje univerzitete (REQ-SW-813).
  if (ownRules && resolveUniversityControl(ownRules) === UNIVERSITY_CONTROL.FEDERAL) {
    return { actions: [], skipped: [], notes: [`Univerzitetima upravlja ${ownRules.confederationName} (${describeUniversityControl(UNIVERSITY_CONTROL.FEDERAL).label}).`] };
  }
  const coveredStateIds = [...await loadGovernmentWorkStateIds(world.simulationId, world.stateId)];
  const universities = await listStateUniversities(world.simulationId, coveredStateIds);
  if (!universities.length) return { actions: [], skipped: [], notes: ['Drzava nema univerzitet.'] };
  const controlOf = await loadControlOf(world.simulationId, coveredStateIds.filter((id) => id !== Number(world.stateId)));
  const levels = await loadStateSkillLevels(world.simulationId, coveredStateIds, params.includeUnemployed);
  const factoryCount = await countStateFactories(world.simulationId, coveredStateIds);
  const labor = await loadStateLaborMarket(world.simulationId, world.stateId);
  const rationalizationFactor = resolveRationalizationFactor(labor, params.rationalizationUnemploymentPercent ?? 5);
  const target = resolveNeededSkillWeights(levels, factoryCount, params, { rationalizationFactor });
  const notes = [
    `Potrebne tezine: ${describeWeights(target)} (${factoryCount} fabrika).`,
    `Trziste rada: ${describeLabor(labor)}; korist racionalizacije x${rationalizationFactor.toFixed(2)}.`
  ];
  const { planned, autonomous } = planUniversityWeights(universities, target, controlOf);
  if (autonomous) notes.push(`Autonomni univerziteti republika (${autonomous}) se ne diraju.`);
  const actions = planned.filter(({ university, weights }) => weightsDiffer(university.skillWeights, weights, params.changeThreshold))
    .map(({ university, weights, guided }) => ({
      universityId: university.id, cityId: university.cityId, skillWeights: weights,
      reason: `${university.name}: tezine ${describeWeights(university.skillWeights)} -> ${describeWeights(weights)}${guided ? ' (smjernice KF)' : ''}`
    }));
  if (!actions.length) notes.push('Svi univerziteti su vec usmjereni prema potrebama.');
  return { actions, skipped: [], notes };
}

async function executeEducationFocus({ simulationId, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => updateCityUniversity(simulationId, action.cityId, action.universityId, { skillWeights: action.skillWeights }));
  }
}

const EDUCATION_HANDLERS = Object.freeze({ 'education.focus': { plan: planEducationFocus, execute: executeEducationFocus } });

export { EDUCATION_HANDLERS };
