import { UNIVERSITY_CONTROL, clampToGuidance, guidanceForUniversity, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { saveUniversityGuidance } from '../../repositories/education/educationFocusRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listStateLabels } from '../../repositories/simulationEducationStatsRepository.js';
import { listSimulationUniversities, updateUniversityDetails } from '../../repositories/simulationUniversityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { loadUniversityGuidance } from './educationTargetService.js';
import { requireProfessionWeights, requireSkillWeights } from './universityValidation.js';

const FOCUS_OPTION = 'education.focus';

// Ko smije usmjeriti univerzitet, isto kao na ekranu grada: republika ne mijenja svoje pod upravom KF,
// a KF ne mijenja autonomne univerzitete članice (REQ-SW-813, REQ-SW-1322).
function resolveLock(control, isOwn, confederationName) {
  if (isOwn && control === UNIVERSITY_CONTROL.FEDERAL) return `Usmjerava ga ${confederationName}.`;
  if (!isOwn && control === UNIVERSITY_CONTROL.AUTONOMOUS) return 'Autonomija republike.';
  return '';
}

async function loadContext(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const names = new Map((await listStateLabels(simulation.id)).map((state) => [state.id, state.name]));
  if (!names.has(stateId)) throw notFoundError('Država nije pronađena.', 'state_not_found');
  const covered = await loadGovernmentWorkStateIds(simulation.id, stateId);
  const rules = new Map();
  for (const id of covered) rules.set(id, await findMemberRules(simulation.id, id));
  const guidanceByMember = new Map();
  for (const [id, memberRules] of rules) if (id !== stateId && memberRules) guidanceByMember.set(id, await loadUniversityGuidance(simulation.id, id));
  const universities = (await listSimulationUniversities(simulation.id)).filter((university) => covered.has(university.stateId))
    .map((university) => {
      const memberRules = rules.get(university.stateId);
      const isOwn = university.stateId === stateId;
      const control = memberRules ? resolveUniversityControl(memberRules) : null;
      const lock = control ? resolveLock(control, isOwn, memberRules.confederationName) : '';
      return { ...university, stateName: names.get(university.stateId) ?? '', lock, isGuided: !isOwn && control === UNIVERSITY_CONTROL.GUIDED,
        // KF uz članicu pod smjernicama vidi važeću smjernicu, odvojeno od stvarnog usmjerenja (REQ-SW-1513).
        guideline: isOwn ? null : guidanceForUniversity(guidanceByMember.get(university.stateId), university.id) };
    });
  return { simulation, stateId, universities, guidance: await loadUniversityGuidance(simulation.id, stateId) };
}

async function presentFocus({ stateId, universities, guidance }) {
  const { enabled } = await loadMandateOptionState(stateId, FOCUS_OPTION);
  return {
    guidance,
    isMinisterSteering: Boolean(enabled),
    universities: universities.map(({ id, name, cityId, cityName, stateId: ownerId, stateName, level, profile, skillWeights, professionWeights, lock, isGuided, guideline }) => ({
      id, name, cityId, cityName, stateId: ownerId, stateName, level, profile, skillWeights, professionWeights, lock, isGuided, guideline
    }))
  };
}

async function getStateUniversityFocus(simulationIdValue, stateIdValue) {
  return presentFocus(await loadContext(simulationIdValue, stateIdValue));
}

function selectUniversities(universities, universityIds) {
  if (!Array.isArray(universityIds) || !universityIds.length) throw validationError('Izaberi bar jedan univerzitet.', 'university_selection_empty');
  const wanted = new Set(universityIds.map((id) => parsePositiveInteger(id, 'ID univerziteta')));
  const selected = universities.filter(({ id }) => wanted.has(id));
  if (selected.length !== wanted.size) throw notFoundError('Neki od izabranih univerziteta ne pripadaju ovoj državi.', 'university_not_found');
  const locked = selected.find(({ lock }) => lock);
  if (locked) throw conflictError(`${locked.name}: ${locked.lock}`, 'university_focus_locked');
  return selected;
}

// Isto usmjerenje za izabrane univerzitete države (REQ-SW-1479, Issue #1095). Sve se upiše ili ništa.
// Vještine i struke se šalju zasebno (REQ-SW-1591). Smjernice KF važe samo za vještine: pod njima svaki univerzitet dobija
// najbliže u svom opsegu, a izbor KF za članicu pod smjernicama postaje smjernica (REQ-SW-1505).
async function saveStateUniversityFocus(simulationIdValue, stateIdValue, body) {
  const professionWeights = body?.professionWeights === undefined ? undefined : requireProfessionWeights(body.professionWeights);
  const requested = body?.skillWeights === undefined && professionWeights ? undefined : requireSkillWeights(body?.skillWeights);
  const context = await loadContext(simulationIdValue, stateIdValue);
  const selected = selectUniversities(context.universities, body?.universityIds);
  await withTransaction(async () => {
    for (const university of selected) {
      const own = guidanceForUniversity(context.guidance, university.id);
      const skillWeights = requested && own ? clampToGuidance(requested, own.target, own.tolerance) : requested ?? university.skillWeights;
      await updateUniversityDetails(university.id, { name: university.name, skillWeights, professionWeights });
      if (requested && university.isGuided) await saveUniversityGuidance(university.id, context.stateId, requested);
    }
  });
  return { ...(await getStateUniversityFocus(simulationIdValue, stateIdValue)), updatedCount: selected.length };
}

export { getStateUniversityFocus, saveStateUniversityFocus };
