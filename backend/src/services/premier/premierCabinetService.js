import {
  MINISTRY_KEYS, listMandateOptions, planAppointments, planMinisterTuning, planStrategyProfile, resolveProfileLabel
} from '../../../../shared/government/index.js';
import { listPremierMayTune, loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadStateStrategy, saveCalmSince, saveStrategyProfile } from '../../repositories/premier/strategyRepository.js';
import { findLastCabinetReshuffleTurn, listSimulationGovernmentPosts, listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { appointEngineerToPost } from '../government/governmentAppointment.js';
import { loadCabinetCandidatePool } from '../government/cabinetCandidateService.js';
import { withWorkValues } from '../government/candidateWorkValueService.js';
import { applyCabinetReshuffle } from '../government/governmentReshuffleService.js';
import {
  buildMinistryInput, loadMinistryContext, loadStateInfrastructureLevels, loadStateLaborMarket
} from '../government/ministryPlannerInput.js';
import { applyPremierMandateChange } from '../government/mandateWriteService.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';

// Imenovanja, strateski profil i podesavanje ministara (REQ-SW-411, REQ-SW-415, REQ-SW-416, REQ-SW-725).
async function planPremierAppoint(world, params, turnNumber) {
  const posts = await listStateGovernmentPosts(world.stateId);
  const pool = await loadCabinetCandidatePool(world.simulationId, world.stateId);
  const free = await withWorkValues(world.simulationId, pool.candidates.filter(({ id }) => !pool.governmentIds.has(id)));
  const plan = planAppointments({
    posts,
    candidates: free,
    fallbackCandidates: await withWorkValues(world.simulationId, pool.fallbackCandidates),
    turnNumber,
    lastReshuffleTurn: await findLastCabinetReshuffleTurn(world.stateId)
  }, params);
  const candidates = [...pool.candidates, ...pool.fallbackCandidates];
  const notes = pool.source === 'confederation'
    ? ['Kandidati iz rezerve konfederacije.', ...plan.notes]
    : plan.notes;
  return { actions: plan.actions, skipped: [], notes, posts, candidates };
}

async function executePremierAppoint({ simulationId, plan, report, turnNumber, world }) {
  const byId = new Map(plan.candidates.map((engineer) => [engineer.id, engineer]));
  const state = { id: world.stateId, name: world.stateName };
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      if (action.type === 'reshuffle') {
        await applyCabinetReshuffle({ simulationId, state, assignments: action.assignments });
        return;
      }
      await withTransaction(async () => {
        const posts = await listStateGovernmentPosts(world.stateId);
        if (posts.some(({ post }) => post === action.post)) throw new Error('Mjesto u vladi je već popunjeno.');
        if ((await listSimulationGovernmentPosts(simulationId)).some(({ engineer }) => engineer.id === action.engineerId)) {
          throw new Error('Kandidat je u međuvremenu dobio funkciju u vladi.');
        }
        await appointEngineerToPost({
          simulationId, state, post: action.post, engineer: byId.get(action.engineerId), posts, turnNumber
        });
      });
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
    reclaimCities: goalBias.reclaimArmament?.cityIds.length ?? 0,
    calmSince, turnNumber, worstNeighborRelation: worstNeighborRelation(world)
  }, params);
  const actions = decision.profile ? [{ profile: decision.profile, reason: decision.reason }] : [];
  return { actions, skipped: [], notes: [`Sadašnji profil: ${resolveProfileLabel(strategy.profile)}.`, ...(decision.profile ? [] : [decision.reason])], calmSince, previousCalm: strategy.calmSince };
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

const countUniversities = (input) => input.cities.filter((city) => !city.isOccupied).reduce((sum, city) => sum + (city.universities?.length ?? 0), 0);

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
