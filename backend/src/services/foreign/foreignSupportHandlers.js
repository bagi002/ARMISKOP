import {
  buildPeaceTerms, describePeaceTerms, pickGrantTarget, planConfederation, resolveSurplus, roundDown
} from '../../../../shared/government/index.js';
import {
  findConfederationMembership, findStateFlags, hasActiveBattle, listConfederations
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listRegularStateIds, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { planApprovedAid } from './approvedAidService.js';
import { loadBudgetDecision, markAidPaid } from '../../repositories/premier/budgetDecisionRepository.js';
import { createSimulationStateBudgetTransferRecord } from '../simulationStateBudgetTransferService.js';
import { declareIndependence } from '../confederation/independenceService.js';
import { planOpportuneSecession } from '../confederation/secessionOpportunityService.js';
import { executeSecessionCoordination, planSecessionTiming } from '../confederation/secessionCoalitionService.js';
import { executeSecessionPreparation, planSecessionPreparation } from '../confederation/secessionPreparationService.js';
import { loadJoinTally, requestPlayerVotes } from '../confederation/joinVoteService.js';
import { listKinStandaloneStates } from './foreignKinStates.js';
import { sharesConfederationNation } from './foreignConfederationKinship.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { uprisingAccessionBlock } from '../../repositories/confederation/uprisingConfederationRepository.js';
import { planRightsDemand, sendAiRightsDemand } from '../confederation/aiRightsDemandService.js';

// Grantovi, konfederacija i sablon mira (REQ-SW-438, REQ-SW-440, REQ-SW-441, REQ-SW-614, REQ-SW-645).

async function planGrants(world, params) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return { actions: [], skipped: ['Država nema podijeljen budžet.'], notes: [] };
  const decision = await loadBudgetDecision(world.stateId);
  if (decision) return planApprovedAid(world, finance, decision);
  const surplus = resolveSurplus(finance.foreignBalance, finance.foreignMandatory, params.keepTurns);
  const amount = roundDown(Math.min(surplus, Math.max(0, finance.foreignBalance) * params.maxPercent / 100));
  if (amount <= 0) return { actions: [], skipped: [], notes: [`Spoljna kasa nema višak iznad obaveza za ${params.keepTurns} poteza.`] };
  const regular = await listRegularStateIds(world.simulationId);
  const points = await loadLatestArmyPoints(world.simulationId);
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  // Preferirani ciljevi (npr. RS / kin pokret) smiju biti i van susjedstva — dodaj favorite u kandidatsku listu.
  const neighborIds = new Set([...world.neighborsOf(world.stateId)]);
  for (const stateId of goalBias.favorStateScores.keys()) neighborIds.add(Number(stateId));
  const neighbors = [...neighborIds].filter((id) => regular.has(id) && !world.ownStates.has(id) && !world.enemies.has(id))
    .map((id) => ({
      stateId: id,
      name: world.stateNames.get(id) ?? `Država ${id}`,
      relation: world.relationOf(world.stateId, id),
      points: points.get(id) ?? 0
    }));
  const target = pickGrantTarget(neighbors, params, goalBias);
  if (!target) return { actions: [], skipped: [], notes: [`Nijedan susjed nema odnos od ${params.minRelation} do ${params.targetRelation}.`] };
  return { actions: [{ target, amount, reason: `Grant ${eur(amount)} državi ${target.name} (odnos ${Math.round(target.relation)})` }], skipped: [], notes: [] };
}

async function executeGrants({ simulationId, world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      await createSimulationStateBudgetTransferRecord(simulationId, {
        mode: 'grant', amount: action.amount, fromStateId: world.stateId, toStateId: action.target.stateId
      });
      if (action.cycleId) await markAidPaid(action.cycleId, action.target.stateId);
    });
  }
}

async function planConfederationOption(world, params) {
  const self = await findStateFlags(world.simulationId, world.stateId);
  if (self?.isConfederation) return { actions: [], skipped: [], notes: ['Država je konfederacija; zahtjeve za pristup rješava saglasnost.'] };
  const found = await findConfederationMembership(world.simulationId, world.stateId);
  const membership = found
    ? {
      ...found,
      relation: world.relationOf(world.stateId, found.confederationId),
      strength: (await loadMemberStrengths(world.simulationId, found.confederationId)).get(world.stateId)
    }
    : null;
  const demand = membership ? await planRightsDemand(world, membership, params) : null;
  // Vanredna ponuda ima priliku za odgovor prije odluke o otcjepljenju.
  if (demand?.action && demand.window === 'extraordinary') {
    return { actions: [{ ...demand, membership }], skipped: [], notes: [] };
  }
  if (demand?.pendingWindow === 'extraordinary') {
    return { actions: [], skipped: [], notes: [demand.reason] };
  }
  const moment = await planOpportuneSecession(world.simulationId, world.stateId, membership);
  if (moment.action) return { actions: [{ ...moment.action, membership }], skipped: [], notes: [] };
  const candidates = [];
  for (const entry of (await listConfederations(world.simulationId)).filter((item) => !world.enemies.has(item.id))) {
    if (!membership && await uprisingAccessionBlock(world.simulationId, entry.id, world.stateId)) continue;
    candidates.push({
      stateId: entry.id, name: entry.name, relation: world.relationOf(world.stateId, entry.id),
      sameNation: await sharesConfederationNation(world.simulationId, world.stateId, entry.id),
      // Procjena glasanja treba samo samostalnoj drzavi (REQ-SW-733).
      tally: membership ? null : await loadJoinTally(world.simulationId, entry.id, world.stateId)
    });
  }
  const pendingJoin = (await listOpenDecisionsByKind(world.simulationId, 'confederation_join')).some((decision) => Number(decision.payload.memberId) === world.stateId);
  const kinStates = membership
    ? await listKinStandaloneStates(world)
    : [];
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  const tunedParams = {
    ...params,
    leaveRelation: Number(params.leaveRelation ?? -20) + goalBias.leaveFloorAdjust()
  };
  const decision = planConfederation({ membership, candidates, pendingJoin, kinStates, atWar: world.enemies.size > 0 }, tunedParams);
  if (decision.action === 'declare_independence' && await hasActiveBattle(world.simulationId, world.stateId)) {
    return { actions: [], skipped: [`${decision.reason}: odloženo, država je u aktivnoj bitci.`], notes: [] };
  }
  // Vracena republika bez nove prilike ne proglasava ponovo (REQ-SW-787), ali i dalje moze traziti prava.
  const declaring = decision.action === 'declare_independence';
  // Usamljena slaba republika ceka saveznike i lobira (REQ-SW-860..862).
  const timing = await planSecessionTiming(world, membership, declaring && !moment.waiting);
  const lonely = declaring && timing.chance && !timing.chance.ready;
  // Priprema za nezavisnost (REQ-SW-896): proglasenje ceka dok spremnost nije dovoljna ili ne istekne rok pripreme.
  const preparation = await planSecessionPreparation(world, membership, {
    declaring: declaring && !moment.waiting && !lonely, coalition: timing.coalition
  });
  const unprepared = declaring && Boolean(preparation?.waiting);
  const secessionBlocked = declaring && (moment.waiting || lonely || unprepared);
  if (decision.action && !secessionBlocked) {
    const reason = declaring && timing.chance ? `${decision.reason}, ${timing.chance.reason}` : decision.reason;
    return { actions: [{ ...decision, reason, membership }], skipped: [], notes: [] };
  }

  if (membership) {
    const coordination = [
      ...(timing.coordination ? [{ ...timing.coordination, membership }] : []),
      ...(preparation ? [{ ...preparation.action, membership }] : [])
    ];
    const notes = lonely ? [`Otcjepljenje odloženo: ${timing.chance.reason}; republika čeka saveznike i lobira.`] : [];
    if (unprepared) notes.push(`Otcjepljenje odloženo: ${preparation.readiness.reason}; republika se priprema.`);
    if (demand.action === 'rights_demand') {
      return { actions: [{ ...demand, membership }, ...coordination], skipped: [], notes };
    }
    if (moment.waiting && declaring) notes.push('Otcjepljenje odloženo: vraćena republika čeka pogodan trenutak.');
    if (!notes.length) notes.push(demand.reason || decision.reason);
    return { actions: coordination, skipped: [], notes };
  }
  return { actions: [], skipped: [], notes: [decision.reason] };
}

async function executeConfederation({ simulationId, world, plan, params, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      if (action.action === 'declare_independence') {
        await declareIndependence(simulationId, world.stateId);
        return;
      }
      if (action.action === 'rights_demand') {
        await sendAiRightsDemand(simulationId, world.stateId, action);
        return;
      }
      if (action.action === 'secession_preparation') {
        await executeSecessionPreparation(simulationId, world, action, turnNumber);
        return;
      }
      if (action.action === 'secession_coordination') {
        await executeSecessionCoordination(simulationId, world, action, turnNumber);
        return;
      }
      const payload = { memberId: world.stateId, memberName: world.stateName, confederationName: action.target.name, contributionPercent: params.contributionPercent };
      await withTransaction(async () => {
        const decisionId = await createPendingDecision({
          simulationId, stateId: action.target.stateId, post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join', payload,
          summary: `${world.stateName} traži pristup konfederaciji ${action.target.name} uz doprinos ${params.contributionPercent}%.`,
          visibleTurn: turnNumber
        });
        await requestPlayerVotes(simulationId, { id: decisionId, stateId: action.target.stateId, payload, visibleTurn: turnNumber }, createPendingDecision);
      });
    });
  }
}

async function planPeaceTerms(world, params) {
  return { actions: [], skipped: [], notes: [`Šablon ponude mira premijera: ${describePeaceTerms(buildPeaceTerms(params, params.ceasefireTurns))}.`] };
}

const FOREIGN_SUPPORT_HANDLERS = Object.freeze({
  'foreign.grants': { plan: planGrants, execute: executeGrants },
  'foreign.confederation': { plan: planConfederationOption, execute: executeConfederation },
  'foreign.peaceTerms': { plan: planPeaceTerms, execute: async () => {} }
});

export { FOREIGN_SUPPORT_HANDLERS };
