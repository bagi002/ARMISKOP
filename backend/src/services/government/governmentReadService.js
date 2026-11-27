import {
  GOVERNMENT_POSTS,
  PREMIER_POST,
  describePerk,
  describePerkAtStrength,
  findPerk,
  listBonusTexts,
  listMandateOptions,
  listMinistryPerks,
  resolvePostLabel
} from '../../../../shared/government/index.js';
import { presentEngineer } from '../../models/simulationEngineerModel.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { listPremierMayTune, listStateMandateRows } from '../../repositories/government/mandateRepository.js';
import { listStatePendingDecisions } from '../../repositories/government/pendingDecisionRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { loadStateGovernment } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { loadEngineerContext } from '../education/engineerReadService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { presentStateGoalsForViewer } from './nationalGoalBiasService.js';
import { resolveNationalGoalLabel } from '../../../../shared/government/nationalGoalPolicy.js';

function presentPerkOption(perk) {
  return { key: perk.key, label: perk.label, description: describePerk(perk.key) };
}

function presentContribution(contribution) {
  if (!contribution?.perkKey) return null;
  return {
    perkKey: contribution.perkKey,
    perkLabel: findPerk(contribution.perkKey)?.label ?? contribution.perkKey,
    strength: contribution.strength,
    matching: contribution.matching,
    breakIn: contribution.breakIn,
    effectText: describePerkAtStrength(contribution.perkKey, Math.min(1, contribution.strength))
  };
}

function presentPost(post, government, presented) {
  const holder = government.posts.find((entry) => entry.post === post) ?? null;
  return {
    post,
    label: resolvePostLabel(post),
    isPremier: post === PREMIER_POST,
    perks: post === PREMIER_POST ? [] : listMinistryPerks(post).map(presentPerkOption),
    appointedTurn: holder?.appointedTurn ?? null,
    holder: holder ? presented.get(holder.engineer.id) ?? null : null,
    contribution: presentContribution(government.details[post]),
    coordination: post === PREMIER_POST && holder ? government.coordination : null
  };
}

// Nacionalni ciljevi samo za GM (player === undefined u GM partiji, ili player.isGm) — REQ-SW-686.
function canViewNationalGoals(player) {
  return player === undefined || player?.isGm === true;
}

// Vlada drzave (REQ-SW-308): funkcije, trenutni bonusi i kandidati (inzenjeri koji rade u drzavi).
async function getStateGovernmentRecord(simulationIdValue, stateIdValue, { player } = {}) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  const government = await loadStateGovernment(state.id);
  const context = await loadEngineerContext(simulation.id);
  const workStateIds = await loadGovernmentWorkStateIds(simulation.id, state.id);
  const diplomatIds = await loadDiplomatEngineerIds(simulation.id);
  const candidates = (await listSimulationEngineers(simulation.id))
    .filter((engineer) => workStateIds.has(engineer.workStateId) && !diplomatIds.has(engineer.id))
    .map((engineer) => presentEngineer(engineer, context));
  const presented = new Map(candidates.map((engineer) => [engineer.id, engineer]));
  const decisions = state.isUnEntity ? { pending: [], recent: [] } : await listStatePendingDecisions(state.id, { limit: 30 });
  const nationalGoals = await presentStateGoalsForViewer(state.id, { canView: canViewNationalGoals(player) });
  return {
    simulation,
    state: { id: state.id, name: state.name, color: state.color ?? null },
    turnNumber: government.turnNumber,
    canHaveGovernment: !state.isUnEntity,
    posts: GOVERNMENT_POSTS.map((post) => presentPost(post, government, presented)),
    rawPosts: government.posts.map((entry) => ({
      post: entry.post,
      appointedTurn: entry.appointedTurn,
      engineer: { id: entry.engineer.id, perkKey: entry.engineer.perkKey, perkXp: entry.engineer.perkXp, level: entry.engineer.level }
    })),
    coordination: government.coordination,
    bonuses: government.bonuses,
    bonusTexts: listBonusTexts(government.bonuses),
    candidates,
    ...(await loadMandateSummary(state.id)),
    pendingDecisions: decisions.pending,
    // Rijesene odluke (najnovije prvo) za vremensku liniju resora (REQ-SW-624).
    recentDecisions: decisions.recent,
    ...(nationalGoals
      ? {
        nationalGoals: nationalGoals.map((goal) => ({
          ...goal,
          label: resolveNationalGoalLabel(goal.kind)
        }))
      }
      : {})
  };
}

// Po funkciji: broj ukljucenih opcija i zastavica premijera (REQ-SW-379); managed = bar jedna ukljucena opcija.
async function loadMandateSummary(stateId) {
  const rows = await listStateMandateRows(stateId);
  const mayTune = await listPremierMayTune(stateId);
  const mandates = Object.fromEntries(GOVERNMENT_POSTS.map((post) => [post, {
    optionCount: listMandateOptions(post).length,
    enabledCount: rows.filter((row) => row.post === post && row.enabled).length,
    premierMayTune: mayTune.get(post) ?? false
  }]));
  const managed = Object.fromEntries(GOVERNMENT_POSTS.map((post) => [post, mandates[post].enabledCount > 0]));
  return { mandates, managed };
}

export { getStateGovernmentRecord };
