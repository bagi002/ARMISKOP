import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { describeLabor, weightsDiffer } from '../../../../shared/government/index.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { UNIVERSITY_CONTROL, describeUniversityControl, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { planUniversityWeights } from './universityControlPlanner.js';
import { listStateUniversities } from '../../repositories/education/educationFocusRepository.js';
import { attempt } from '../general/generalReport.js';
import { loadUniversityGuidance, resolveEducationTarget } from './educationTargetService.js';
import { planProfessionFocus } from '../science/professionTargetService.js';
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
  if (!universities.length) return { actions: [], skipped: [], notes: ['Država nema univerzitet.'] };
  const controlOf = await loadControlOf(world.simulationId, coveredStateIds.filter((id) => id !== Number(world.stateId)));
  const { target, factoryCount, labor, rationalizationFactor } = await resolveEducationTarget(world.simulationId, world.stateId, params);
  const notes = [
    `Potrebne težine: ${describeWeights(target)} (${factoryCount} fabrika).`,
    `Tržište rada: ${describeLabor(labor)}; korist racionalizacije x${rationalizationFactor.toFixed(2)}.`
  ];
  // Republika pod smjernicama bira sama, ali samo u dozvoljenom opsegu (REQ-SW-1505).
  const guidance = await loadUniversityGuidance(world.simulationId, world.stateId);
  if (guidance) notes.push(`Smjernice ${ownRules.confederationName}: svaka težina odstupa najviše ${guidance.tolerance}.`);
  const { planned, autonomous } = planUniversityWeights(universities, target, controlOf, guidance);
  if (autonomous) notes.push(`Autonomni univerziteti republika (${autonomous}) se ne diraju.`);
  const actions = planned.filter(({ university, weights, isOutside }) => isOutside || weightsDiffer(university.skillWeights, weights, params.changeThreshold))
    .map(({ university, weights, guided }) => ({
      universityId: university.id, cityId: university.cityId, skillWeights: weights,
      reason: `${university.name}: težine ${describeWeights(university.skillWeights)} -> ${describeWeights(weights)}${guided ? ' (smjernice KF)' : ''}`
    }));
  actions.push(...await planProfessionFocus(world.simulationId, coveredStateIds, planned.map(({ university }) => university)));
  if (!actions.length) notes.push(guidance ? 'Svi univerziteti su već usmjereni u granicama smjernica.' : 'Svi univerziteti su već usmjereni prema potrebama.');
  return { actions, skipped: [], notes };
}

async function executeEducationFocus({ simulationId, plan, report }) {
  for (const action of plan.actions) {
    const { skillWeights, professionWeights } = action;
    await attempt(report, action.reason, () => updateCityUniversity(simulationId, action.cityId, action.universityId,
      professionWeights ? { professionWeights } : { skillWeights }));
  }
}

const EDUCATION_HANDLERS = Object.freeze({ 'education.focus': { plan: planEducationFocus, execute: executeEducationFocus } });

export { EDUCATION_HANDLERS };
