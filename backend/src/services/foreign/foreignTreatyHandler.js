import { BUDGET_KEYS } from '../../../../shared/economy/index.js';
import { OFFER_KIND_LABELS, TREATY_KINDS, UNIFICATION_MIN_RELATION, isTreatyKind } from '../../../../shared/diplomacy/index.js';
import { decideTreatyOffer, decideUltimatum, pickGoalAlliance, pickTreatyProposal, pickUltimatumTarget } from '../../../../shared/government/index.js';
import { invalidatePhaseCache } from '../../repositories/cache/phaseCache.js';
import { listPendingOffers, listStateOffers } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { listRegularStateIds, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { eur } from '../defense/defensePlanService.js';
import { answerDiplomacyOffer, cancelDiplomacyTreaty, createDiplomacyOffer } from '../diplomacy/diplomacyOfferService.js';
import { attempt } from '../general/generalReport.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { createUnificationOffer } from '../diplomacy/unificationService.js';
import { loadUnificationWorld } from '../../repositories/unification/unificationPartiesRepository.js';
import { listPendingUnifications } from '../../repositories/unification/unificationRepository.js';
import { listActiveStateGoals } from '../../repositories/government/nationalGoalRepository.js';
import { loadPassageContext } from './passageContext.js';
import { loadDiplomacyRestrictions } from '../diplomacy/diplomacyRestrictionService.js';
import { COOLDOWN_TURNS, blockedKindsFor, enemyOfAlly, sharedEnemyCount, sharedThreat } from './treatyCandidates.js';

// Sporazumi i ultimatumi (REQ-SW-435, REQ-SW-436). Druge države se obraćaju konfederaciji; republici samo kad su s njom
// bliže nego sa konfederacijom, a ona ima svoju spoljnu politiku (REQ-SW-1520).
const ULTIMATUM_DEADLINE = 2;
// Dok obje države ugrožava ista jača sila, savez se ne raskida zbog hladnijeg odnosa.
const KEEP_ALLY_THREAT = 0.3;

function nameOf(world, id) {
  return world.stateNames.get(id) ?? `Država ${id}`;
}

// Članica tuđe konfederacije.
function isForeignMember(world, id) {
  const confederationId = world.confederationOf?.get(id);
  return confederationId !== undefined && confederationId !== (world.confederationOf.get(world.stateId) ?? world.stateId);
}

async function planAnswers(world, params, pending) {
  const actions = [];
  const { denial } = await loadDiplomacyRestrictions(world.simulationId);
  const points = await loadLatestArmyPoints(world.simulationId);
  const balances = await loadPotBalances(world.stateId);
  const passage = await loadPassageContext(world);
  const budget = balances ? BUDGET_KEYS.reduce((sum, key) => sum + balances[key], 0) : 0;
  for (const offer of pending.filter((entry) => entry.toStateId === world.stateId)) {
    const from = nameOf(world, offer.fromStateId);
    // Vlada van scene / autonomija clanice KF (REQ-SW-911): takvu ponudu ministar odbija.
    const restricted = isTreatyKind(offer.kind) ? denial(offer.kind, offer.fromStateId, offer.toStateId) : null;
    if (restricted) {
      actions.push({ type: 'answer', offerId: offer.id, answer: 'reject', reason: `${OFFER_KIND_LABELS[offer.kind]} od ${from}: odbijen (${restricted})` });
    } else if (isTreatyKind(offer.kind)) {
      const context = { isEnemy: world.enemies.has(offer.fromStateId), enemyOfAlly: enemyOfAlly(world, offer.fromStateId), sharedThreat: sharedThreat(world, offer.fromStateId) };
      const verdict = offer.kind === 'passage'
        ? await passage.decideOffer(offer, params)
        : decideTreatyOffer(offer.kind, world.relationOf(world.stateId, offer.fromStateId), params, context);
      actions.push({ type: 'answer', offerId: offer.id, answer: verdict.accept ? 'accept' : 'reject', reason: `${OFFER_KIND_LABELS[offer.kind]} od ${from}: ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})` });
    } else if (offer.kind === 'ultimatum' && params.answerUltimatums) {
      const demand = { type: offer.terms.demand, amount: Number(offer.terms.amount) || 0, isCapital: offer.terms.cityId === world.capital?.id };
      const verdict = decideUltimatum({ demand, senderPoints: points.get(offer.fromStateId) ?? 0, ourPoints: points.get(world.stateId) ?? 0, budget }, params);
      actions.push({ type: 'answer', offerId: offer.id, answer: verdict.accept ? 'accept' : 'reject', reason: `Ultimatum od ${from}: ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})` });
    }
  }
  return actions;
}

async function loadAllianceTargets(stateId) {
  return (await listActiveStateGoals(stateId))
    .filter((goal) => goal.kind === 'alliance_with' && Number(goal.params?.targetStateId) > 0)
    .sort((left, right) => left.priority - right.priority)
    .map((goal) => Number(goal.params.targetStateId));
}

async function planProposal(world, params, pending, history, turnNumber, regular, goalBias = null, denial = () => null) {
  const neighbors = world.neighborsOf?.(world.stateId) ?? new Set();
  const passage = await loadPassageContext(world);
  const candidates = await Promise.all(regular.filter((id) => !world.enemies.has(id)).map(async (id) => ({
    stateId: id,
    name: nameOf(world, id),
    relation: world.relationOf(world.stateId, id),
    blockedKinds: blockedKindsFor(world, id, pending, history, turnNumber, (kind) => denial(kind, world.stateId, id)),
    sharesBorder: neighbors.has?.(id) || neighbors.has(id),
    sharedEnemyCount: sharedEnemyCount(world, id),
    sharedThreat: sharedThreat(world, id),
    isEnemy: false,
    enemyOfAlly: enemyOfAlly(world, id),
    passageNeed: (await passage.needOf(world.stateId, id))?.reason ?? null
  })));
  const powers = candidates.filter((entry) => !isForeignMember(world, entry.stateId));
  const closerMembers = candidates.filter((entry) => isForeignMember(world, entry.stateId)
    && entry.relation > world.relationOf(world.stateId, world.confederationOf.get(entry.stateId)));
  // Ciljna drzava nacionalnog cilja "Saveznistvo" ima prednost i blazi prag (REQ-SW-729).
  const goalPick = pickGoalAlliance(candidates, params, goalBias, await loadAllianceTargets(world.stateId));
  if (goalPick) {
    return { type: 'propose', toStateId: goalPick.stateId, kind: 'alliance', reason: `Predlog: ${TREATY_KINDS.alliance.label} državi ${goalPick.name} (nacionalni cilj, odnos ${Math.round(goalPick.relation)} >= ${goalPick.needed})` };
  }
  const pick = pickTreatyProposal(powers, params, goalBias) ?? pickTreatyProposal(closerMembers, params, goalBias);
  if (!pick) return null;
  return { type: 'propose', toStateId: pick.stateId, kind: pick.kind, reason: `Predlog: ${TREATY_KINDS[pick.kind].label} državi ${pick.name} (odnos ${Math.round(pick.relation)}${pick.kind === 'passage' ? `; ${pick.passageNeed}` : ''})` };
}

async function planUltimatum(world, params, pending, history, turnNumber, regular, goalBias = null, denial = () => null) {
  const points = await loadLatestArmyPoints(world.simulationId);
  const recent = (id) => [...pending, ...history].some((offer) => offer.kind === 'ultimatum' && offer.fromStateId === world.stateId
    && offer.toStateId === id && (offer.status === 'pending' || offer.createdTurn >= turnNumber - COOLDOWN_TURNS));
  const neighbors = [...world.neighborsOf(world.stateId)].filter((id) => regular.includes(id) && !world.enemies.has(id) && !world.allies.has(id) && !recent(id)
    && !denial('ultimatum', world.stateId, id))
    .map((id) => ({ stateId: id, name: nameOf(world, id), relation: world.relationOf(world.stateId, id), points: points.get(id) ?? 0, sharesBorder: true }));
  const target = pickUltimatumTarget(neighbors, points.get(world.stateId) ?? 0, params, goalBias);
  if (!target) return null;
  if (params.ultimatumCells) {
    return { type: 'ultimatum', toStateId: target.stateId, terms: { deadlineTurns: ULTIMATUM_DEADLINE, demand: 'cells', cellCount: params.ultimatumCellCount, text: 'Ministar spoljnih poslova traži granične ćelije.' }, reason: `Ultimatum državi ${target.name}: ${params.ultimatumCellCount} graničnih ćelija (odnos ${Math.round(target.relation)})` };
  }
  const income = (await loadFinanceState(world.simulationId, target.stateId))?.expectedIncome ?? 0;
  const amount = Math.round(income * params.ultimatumMoneyPercent / 100);
  if (amount <= 0) return null;
  return { type: 'ultimatum', toStateId: target.stateId, terms: { deadlineTurns: ULTIMATUM_DEADLINE, demand: 'money', amount, text: 'Ministar spoljnih poslova traži novac.' }, reason: `Ultimatum državi ${target.name}: ${eur(amount)} (odnos ${Math.round(target.relation)})` };
}

// Najava raskida saveza (REQ-SW-445): savez sa odnosom ispod praga, ako raskid vec nije najavljen.
function planCancellations(world, params) {
  if (!params.cancelAlliances) return [];
  return world.treaties.filter((treaty) => treaty.kind === 'alliance' && treaty.noticeTurn === null
    && [treaty.stateAId, treaty.stateBId].includes(world.stateId))
    .map((treaty) => ({ treaty, otherId: treaty.stateAId === world.stateId ? treaty.stateBId : treaty.stateAId }))
    .filter(({ otherId }) => world.relationOf(world.stateId, otherId) < params.cancelAllianceRelation && sharedThreat(world, otherId) < KEEP_ALLY_THREAT)
    .map(({ treaty, otherId }) => ({
      type: 'cancel', treatyId: treaty.id,
      reason: `Najava raskida saveza sa državom ${nameOf(world, otherId)} (odnos ${Math.round(world.relationOf(world.stateId, otherId))} < ${params.cancelAllianceRelation})`
    }));
}

async function planUnificationFromGoals(world, goalBias) {
  const goals = await listActiveStateGoals(world.stateId);
  const unify = goals.filter((goal) => goal.kind === 'unify_with' && Number(goal.params?.targetStateId) > 0);
  if (!unify.length) return null;
  const pending = await listPendingUnifications(world.simulationId);
  const uniWorld = await loadUnificationWorld(world.simulationId);
  for (const goal of unify) {
    const targetId = Number(goal.params.targetStateId);
    if (world.enemies.has(targetId)) continue;
    if (pending.some((offer) => (
      (offer.hostStateId === world.stateId && offer.absorbedStateId === targetId)
      || (offer.hostStateId === targetId && offer.absorbedStateId === world.stateId)
    ))) continue;
    const relation = world.relationOf(world.stateId, targetId);
    // Blagi prag: 5 ispod minimuma samo ako je favor jak; inace standardni minimum.
    const favor = goalBias.relationScoreBonus(targetId);
    const needed = favor >= 3 ? UNIFICATION_MIN_RELATION - 5 : UNIFICATION_MIN_RELATION;
    if (relation < needed) continue;
    const blocker = uniWorld.blockerOf(world.stateId, targetId);
    if (blocker) continue;
    return {
      type: 'unification',
      toStateId: targetId,
      reason: `Ponuda ujedinjenja državi ${nameOf(world, targetId)} (nacionalni cilj, odnos ${Math.round(relation)})`
    };
  }
  return null;
}

async function planTreaties(world, params, turnNumber) {
  const pending = await listPendingOffers(world.simulationId);
  const history = await listStateOffers(world.simulationId, world.stateId, 100);
  const regular = [...(await listRegularStateIds(world.simulationId))].filter((id) => id !== world.stateId && !world.ownStates.has(id));
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  const { denial } = await loadDiplomacyRestrictions(world.simulationId);
  const actions = [...planCancellations(world, params), ...(await planAnswers(world, params, pending))];
  const notes = [];
  const proposal = params.proposeTreaties
    ? await planProposal(world, params, pending, history, turnNumber, regular, goalBias, denial)
    : null;
  if (proposal) actions.push(proposal); else if (params.proposeTreaties) notes.push('Nijedna država nema odnos za novi sporazum.');
  const ultimatum = params.sendUltimatums
    ? await planUltimatum(world, params, pending, history, turnNumber, regular, goalBias, denial)
    : null;
  if (ultimatum) actions.push(ultimatum);
  const unification = await planUnificationFromGoals(world, goalBias);
  if (unification) actions.push(unification);
  return { actions, skipped: [], notes: actions.length ? notes : [...notes, 'Nema ponuda ni ultimatuma za odgovor.'] };
}

async function executeTreaties({ simulationId, world, plan, params, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => {
      if (action.type === 'cancel') return cancelDiplomacyTreaty(simulationId, action.treatyId, { stateId: world.stateId });
      if (action.type === 'answer') {
        // Prihvacen ultimatum moze predati celije; ostale drzave faze citaju svjezu mapu (REQ-SW-476).
        if (action.answer === 'accept') invalidatePhaseCache();
        return answerDiplomacyOffer(simulationId, action.offerId, action.answer);
      }
      if (action.type === 'ultimatum') return createDiplomacyOffer(simulationId, { fromStateId: world.stateId, toStateId: action.toStateId, kind: 'ultimatum', terms: action.terms });
      if (action.type === 'unification') {
        return createUnificationOffer(simulationId, { fromStateId: world.stateId, toStateId: action.toStateId });
      }
      return createDiplomacyOffer(simulationId, { fromStateId: world.stateId, toStateId: action.toStateId, kind: action.kind, terms: { durationTurns: params.durationTurns, direction: 'to_sender' } });
    });
  }
}

const TREATY_HANDLER = Object.freeze({ plan: planTreaties, execute: executeTreaties });

export { TREATY_HANDLER, planAnswers };
