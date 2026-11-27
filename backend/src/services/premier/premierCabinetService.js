import {
  MINISTRY_KEYS, listMandateOptions, planAppointments, planMinisterTuning, planStrategyProfile, resolveProfileLabel
} from '../../../../shared/government/index.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { listPremierMayTune, loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadStateStrategy, saveCalmSince, saveStrategyProfile } from '../../repositories/premier/strategyRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { appointEngineerToPost } from '../government/governmentAppointment.js';
import {
  buildMinistryInput, loadMinistryContext, loadStateInfrastructureLevels, loadStateLaborMarket
} from '../government/ministryPlannerInput.js';
import { countUniversities } from './budgetSituationService.js';
import { applyPremierMandateChange } from '../government/mandateWriteService.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';

// Imenovanja, strateski profil i podesavanje ministara (REQ-SW-411, REQ-SW-415, REQ-SW-416).
async function planPremierAppoint(world, params, turnNumber) {
  const posts = await listStateGovernmentPosts(world.stateId);
  const workStateIds = await loadGovernmentWorkStateIds(world.simulationId, world.stateId);
  const diplomatIds = await loadDiplomatEngineerIds(world.simulationId);
  const candidates = (await listSimulationEngineers(world.simulationId))
    .filter((engineer) => workStateIds.has(engineer.workStateId) && !diplomatIds.has(engineer.id))
    .map((engineer) => ({ ...engineer, name: `${engineer.firstName} ${engineer.lastName}` }));
  const plan = planAppointments({ posts, candidates, turnNumber }, params);
  return { actions: plan.actions, skipped: [], notes: plan.notes, posts, candidates };
}

async function executePremierAppoint({ simulationId, plan, report, turnNumber, world }) {
  const byId = new Map(plan.candidates.map((engineer) => [engineer.id, engineer]));
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      const posts = await listStateGovernmentPosts(world.stateId);
      await withTransaction(() => appointEngineerToPost({
        simulationId, state: { id: world.stateId, name: world.stateName }, post: action.post, engineer: byId.get(action.engineerId), posts, turnNumber
      }));
    });
  }
}

function worstNeighborRelation(world) {
  const values = [...world.neighborsOf(world.stateId)].filter((id) => id !== world.stateId).map((id) => world.relationOf(world.stateId, id));
  return values.length ? Math.min(...values) : null;
}

async function planPremierStrategy(world, params, turnNumber) {
  const strategy = await loadStateStrategy(world.stateId);
  const threatened = world.enemies.size > 0;
  const calmSince = threatened || world.occupiedCities.length ? turnNumber : strategy.calmSince;
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  // Blagi lean ka ekonomskom profilu kad GM drzi balanced i ciljevi to traze (REQ-SW-686).
  let gmProfile = strategy.gmProfile;
  if (!threatened && goalBias.economicLean > 0.05 && strategy.gmProfile === 'balanced' && goalBias.preferredProfile) {
    gmProfile = goalBias.preferredProfile;
  }
  const decision = planStrategyProfile({
    profile: strategy.profile, gmProfile, threatened, occupiedCities: world.occupiedCities.length,
    calmSince, turnNumber, worstNeighborRelation: worstNeighborRelation(world)
  }, params);
  const actions = decision.profile ? [{ profile: decision.profile, reason: decision.reason }] : [];
  return { actions, skipped: [], notes: [`Sadasnji profil: ${resolveProfileLabel(strategy.profile)}.`, ...(decision.profile ? [] : [decision.reason])], calmSince, previousCalm: strategy.calmSince };
}

async function executePremierStrategy({ plan, report, world }) {
  if (plan.calmSince !== plan.previousCalm) await saveCalmSince(world.stateId, plan.calmSince);
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => saveStrategyProfile(world.stateId, action.profile));
  }
}

async function loadTunablePosts(stateId) {
  const allowed = await listPremierMayTune(stateId);
  const posts = [];
  for (const post of MINISTRY_KEYS.filter((key) => allowed.get(key))) {
    const options = [];
    for (const option of listMandateOptions(post)) {
      const state = await loadMandateOptionState(stateId, option.key, post);
      options.push({ key: option.key, label: option.label, enabled: state.enabled, params: state.params, needsConfirmation: option.needsConfirmation, directiveMinistry: option.directiveMinistry });
    }
    posts.push({ post, options });
  }
  return posts;
}

async function planPremierTuning(world, params) {
  const strategy = await loadStateStrategy(world.stateId);
  const labor = await loadStateLaborMarket(world.simulationId, world.stateId);
  const infrastructure = await loadStateInfrastructureLevels(world.simulationId, world.stateId);
  const education = await buildMinistryInput('education', await loadMinistryContext(world.simulationId, 'education'), world.stateId);
  const plan = planMinisterTuning({
    posts: await loadTunablePosts(world.stateId), profile: strategy.profile, labor, infrastructure,
    universities: countUniversities(education)
  }, params);
  return { actions: plan.actions, skipped: [], notes: plan.notes };
}

async function executePremierTuning({ simulationId, plan, report, turnNumber, world }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => withTransaction(() => applyPremierMandateChange({
      simulationId, stateId: world.stateId, post: action.post, optionKey: action.optionKey, enabled: action.enabled, params: action.params, turnNumber
    })));
  }
}

export {
  executePremierAppoint, executePremierStrategy, executePremierTuning, planPremierAppoint, planPremierStrategy, planPremierTuning
};
