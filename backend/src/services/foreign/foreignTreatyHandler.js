import { BUDGET_KEYS } from '../../../../shared/economy/index.js';
import { OFFER_KIND_LABELS, TREATY_KINDS, isTreatyKind } from '../../../../shared/diplomacy/index.js';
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
import { UNIFICATION_MIN_RELATION } from '../../../../shared/diplomacy/index.js';

// Sporazumi i ultimatumi (REQ-SW-435, REQ-SW-436).
const COOLDOWN_TURNS = 8;
const ULTIMATUM_DEADLINE = 2;

function nameOf(world, id) {
  return world.stateNames.get(id) ?? `Drzava ${id}`;
}

function enemyOfAlly(world, otherId) {
  return [...world.allies].some((allyId) => Number(world.relationOf(allyId, otherId) ?? 0) <= -60);
}

async function planAnswers(world, params, pending) {
  const actions = [];
  const points = await loadLatestArmyPoints(world.simulationId);
  const balances = await loadPotBalances(world.stateId);
  const budget = balances ? BUDGET_KEYS.reduce((sum, key) => sum + balances[key], 0) : 0;
  for (const offer of pending.filter((entry) => entry.toStateId === world.stateId)) {
    const from = nameOf(world, offer.fromStateId);
    if (isTreatyKind(offer.kind)) {
      const verdict = decideTreatyOffer(offer.kind, world.relationOf(world.stateId, offer.fromStateId), params, {
        isEnemy: world.enemies.has(offer.fromStateId),
        enemyOfAlly: enemyOfAlly(world, offer.fromStateId)
      });
      actions.push({ type: 'answer', offerId: offer.id, answer: verdict.accept ? 'accept' : 'reject', reason: `${OFFER_KIND_LABELS[offer.kind]} od ${from}: ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})` });
    } else if (offer.kind === 'ultimatum' && params.answerUltimatums) {
      const demand = { type: offer.terms.demand, amount: Number(offer.terms.amount) || 0, isCapital: offer.terms.cityId === world.capital?.id };
      const verdict = decideUltimatum({ demand, senderPoints: points.get(offer.fromStateId) ?? 0, ourPoints: points.get(world.stateId) ?? 0, budget }, params);
      actions.push({ type: 'answer', offerId: offer.id, answer: verdict.accept ? 'accept' : 'reject', reason: `Ultimatum od ${from}: ${verdict.accept ? 'prihvacen' : 'odbijen'} (${verdict.reason})` });
    }
  }
  return actions;
}

// Vrste koje se ne predlazu: postoji sporazum, ponuda ceka ili je nasa ponuda odbijena u zadnjih COOLDOWN_TURNS poteza.
function blockedKindsFor(world, otherId, pending, history, turnNumber) {
  const blocked = new Set();
  world.treaties.filter((treaty) => [treaty.stateAId, treaty.stateBId].includes(world.stateId) && [treaty.stateAId, treaty.stateBId].includes(otherId))
    .forEach((treaty) => blocked.add(treaty.kind));
  pending.filter((offer) => [offer.fromStateId, offer.toStateId].includes(otherId) && [offer.fromStateId, offer.toStateId].includes(world.stateId))
    .forEach((offer) => blocked.add(offer.kind));
  history.filter((offer) => offer.fromStateId === world.stateId && offer.toStateId === otherId && offer.status === 'rejected' && offer.resolvedTurn >= turnNumber - COOLDOWN_TURNS)
    .forEach((offer) => blocked.add(offer.kind));
  return blocked;
}

function sharedEnemyCount(world, otherId) {
  let count = 0;
  for (const enemyId of world.enemies) {
    if (Number(world.relationOf(otherId, enemyId) ?? 0) <= -40) count += 1;
  }
  return count;
}

async function loadAllianceTargets(stateId) {
  return (await listActiveStateGoals(stateId))
    .filter((goal) => goal.kind === 'alliance_with' && Number(goal.params?.targetStateId) > 0)
    .sort((left, right) => left.priority - right.priority)
    .map((goal) => Number(goal.params.targetStateId));
}

async function planProposal(world, params, pending, history, turnNumber, regular, goalBias = null) {
  const neighbors = world.neighborsOf?.(world.stateId) ?? new Set();
  const candidates = regular.filter((id) => !world.enemies.has(id)).map((id) => ({
    stateId: id,
    name: nameOf(world, id),
    relation: world.relationOf(world.stateId, id),
    blockedKinds: blockedKindsFor(world, id, pending, history, turnNumber),
    sharesBorder: neighbors.has?.(id) || neighbors.has(id),
    sharedEnemyCount: sharedEnemyCount(world, id),
    isEnemy: false,
    enemyOfAlly: enemyOfAlly(world, id)
  }));
  // Ciljna drzava nacionalnog cilja "Saveznistvo" ima prednost i blazi prag (REQ-SW-729).
  const goalPick = pickGoalAlliance(candidates, params, goalBias, await loadAllianceTargets(world.stateId));
  if (goalPick) {
    return { type: 'propose', toStateId: goalPick.stateId, kind: 'alliance', reason: `Predlog: ${TREATY_KINDS.alliance.label} drzavi ${goalPick.name} (nacionalni cilj, odnos ${Math.round(goalPick.relation)} >= ${goalPick.needed})` };
  }
  const pick = pickTreatyProposal(candidates, params, goalBias);
  if (!pick) return null;
  return { type: 'propose', toStateId: pick.stateId, kind: pick.kind, reason: `Predlog: ${TREATY_KINDS[pick.kind].label} drzavi ${pick.name} (odnos ${Math.round(pick.relation)})` };
}

async function planUltimatum(world, params, pending, history, turnNumber, regular, goalBias = null) {
  const points = await loadLatestArmyPoints(world.simulationId);
  const recent = (id) => [...pending, ...history].some((offer) => offer.kind === 'ultimatum' && offer.fromStateId === world.stateId
    && offer.toStateId === id && (offer.status === 'pending' || offer.createdTurn >= turnNumber - COOLDOWN_TURNS));
  const neighbors = [...world.neighborsOf(world.stateId)].filter((id) => regular.includes(id) && !world.enemies.has(id) && !world.allies.has(id) && !recent(id))
    .map((id) => ({ stateId: id, name: nameOf(world, id), relation: world.relationOf(world.stateId, id), points: points.get(id) ?? 0, sharesBorder: true }));
  const target = pickUltimatumTarget(neighbors, points.get(world.stateId) ?? 0, params, goalBias);
  if (!target) return null;
  if (params.ultimatumCells) {
    return { type: 'ultimatum', toStateId: target.stateId, terms: { deadlineTurns: ULTIMATUM_DEADLINE, demand: 'cells', cellCount: params.ultimatumCellCount, text: 'Ministar spoljnih poslova trazi granicne celije.' }, reason: `Ultimatum drzavi ${target.name}: ${params.ultimatumCellCount} granicnih celija (odnos ${Math.round(target.relation)})` };
  }
  const income = (await loadFinanceState(world.simulationId, target.stateId))?.expectedIncome ?? 0;
  const amount = Math.round(income * params.ultimatumMoneyPercent / 100);
  if (amount <= 0) return null;
  return { type: 'ultimatum', toStateId: target.stateId, terms: { deadlineTurns: ULTIMATUM_DEADLINE, demand: 'money', amount, text: 'Ministar spoljnih poslova trazi novac.' }, reason: `Ultimatum drzavi ${target.name}: ${eur(amount)} (odnos ${Math.round(target.relation)})` };
}

// Najava raskida saveza (REQ-SW-445): savez sa odnosom ispod praga, ako raskid vec nije najavljen.
function planCancellations(world, params) {
  if (!params.cancelAlliances) return [];
  return world.treaties.filter((treaty) => treaty.kind === 'alliance' && treaty.noticeTurn === null
    && [treaty.stateAId, treaty.stateBId].includes(world.stateId))
    .map((treaty) => ({ treaty, otherId: treaty.stateAId === world.stateId ? treaty.stateBId : treaty.stateAId }))
    .filter(({ otherId }) => world.relationOf(world.stateId, otherId) < params.cancelAllianceRelation)
    .map(({ treaty, otherId }) => ({
      type: 'cancel', treatyId: treaty.id,
      reason: `Najava raskida saveza sa drzavom ${nameOf(world, otherId)} (odnos ${Math.round(world.relationOf(world.stateId, otherId))} < ${params.cancelAllianceRelation})`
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
      reason: `Ponuda ujedinjenja drzavi ${nameOf(world, targetId)} (nacionalni cilj, odnos ${Math.round(relation)})`
    };
  }
  return null;
}

async function planTreaties(world, params, turnNumber) {
  const pending = await listPendingOffers(world.simulationId);
  const history = await listStateOffers(world.simulationId, world.stateId, 100);
  const regular = [...(await listRegularStateIds(world.simulationId))].filter((id) => id !== world.stateId && !world.ownStates.has(id));
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  const actions = [...planCancellations(world, params), ...(await planAnswers(world, params, pending))];
  const notes = [];
  const proposal = params.proposeTreaties
    ? await planProposal(world, params, pending, history, turnNumber, regular, goalBias)
    : null;
  if (proposal) actions.push(proposal); else if (params.proposeTreaties) notes.push('Nijedna drzava nema odnos za novi sporazum.');
  const ultimatum = params.sendUltimatums
    ? await planUltimatum(world, params, pending, history, turnNumber, regular, goalBias)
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
      return createDiplomacyOffer(simulationId, { fromStateId: world.stateId, toStateId: action.toStateId, kind: action.kind, terms: { durationTurns: params.durationTurns, direction: 'mutual' } });
    });
  }
}

const TREATY_HANDLER = Object.freeze({ plan: planTreaties, execute: executeTreaties });

export { TREATY_HANDLER, planAnswers };
