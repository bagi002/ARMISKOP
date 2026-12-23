import { CABINET_RESHUFFLE_MIN_REPLACEMENTS, nextCabinetReshuffleTurn } from '../../../../shared/government/cabinetReshufflePolicy.js';
import { findLastCabinetReshuffleTurn } from '../../repositories/simulationGovernmentRepository.js';
import {
  GOVERNMENT_POSTS,
  PREMIER_POST,
  describePerk,
  describePerkAtStrength,
  describeRetirementOutlook,
  findPerk,
  listBonusTexts,
  listMandateOptions,
  listMinistryPerks,
  resolvePostLabel
} from '../../../../shared/government/index.js';
import { presentEngineer } from '../../models/simulationEngineerModel.js';
import { listPremierMayTune, listStateMandateRows } from '../../repositories/government/mandateRepository.js';
import { listStatePendingDecisions } from '../../repositories/government/pendingDecisionRepository.js';
import { loadStateGovernment } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadEngineerContext } from '../education/engineerReadService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { loadCabinetCandidatePool } from './cabinetCandidateService.js';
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

// Vlada drzave (REQ-SW-308, REQ-SW-725): funkcije, bonusi i kandidati (lokalni, uz rezervu konfederacije).
async function getStateGovernmentRecord(simulationIdValue, stateIdValue, { player } = {}) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  const government = await loadStateGovernment(state.id);
  const context = await loadEngineerContext(simulation.id);
  const pool = await loadCabinetCandidatePool(simulation.id, state.id);
  // Svaki kandidat i ministar nosi poteze do penzije i upozorenje (REQ-SW-1182).
  const present = (engineer) => ({
    ...presentEngineer(engineer, context),
    inMemberGovernment: pool.memberMinisterIds.has(engineer.id),
    retirement: describeRetirementOutlook(engineer.graduatedTurn, government.turnNumber)
  });
  const freeLocal = pool.candidates.filter((engineer) => !pool.governmentIds.has(engineer.id));
  // Rezervu konfederacije u pickeru pokazujemo tek kad nema slobodnog lokalnog kandidata (REQ-SW-725).
  const candidateEngineers = freeLocal.length > 0
    ? pool.candidates
    : [...pool.candidates, ...pool.fallbackCandidates];
  const candidates = candidateEngineers.map(present);
  // Lokalni kandidati imaju prednost i ovdje; rezerva ulazi kad ih nema dovoljno za rekonstrukciju (REQ-SW-777).
  // Konfederaciji su ponudjeni i ministri clanica (REQ-SW-1390).
  const memberMinisters = pool.candidates.filter((engineer) => pool.memberMinisterIds.has(engineer.id));
  const reshuffleCandidates = [...freeLocal, ...(freeLocal.length >= CABINET_RESHUFFLE_MIN_REPLACEMENTS ? [] : pool.fallbackCandidates), ...memberMinisters]
    .map(present);
  const presented = new Map(candidates.map((engineer) => [engineer.id, engineer]));
  for (const entry of government.posts) {
    if (!presented.has(entry.engineer.id)) {
      presented.set(entry.engineer.id, present(entry.engineer));
    }
  }
  const decisions = state.isUnEntity ? { pending: [], recent: [] } : await listStatePendingDecisions(state.id, { limit: 30 });
  const nationalGoals = await presentStateGoalsForViewer(simulation.id, state.id, { canView: canViewNationalGoals(player) });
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
    reshuffle: {
      candidates: reshuffleCandidates,
      minimum: CABINET_RESHUFFLE_MIN_REPLACEMENTS,
      nextTurn: nextCabinetReshuffleTurn(await findLastCabinetReshuffleTurn(state.id))
    },
    candidateSource: freeLocal.length > 0 ? 'local' : (pool.fallbackCandidates.length || pool.source === 'confederation' ? 'confederation' : pool.source),
    ...(await loadMandateSummary(state.id)),
    pendingDecisions: decisions.pending,
    // Rijesene odluke (najnovije prvo) za vremensku liniju resora (REQ-SW-624).
    recentDecisions: decisions.recent,
    ...(nationalGoals
      ? {
        nationalGoals: nationalGoals.map((goal) => ({
          ...goal,
          label: goal.label ?? resolveNationalGoalLabel(goal.kind)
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
