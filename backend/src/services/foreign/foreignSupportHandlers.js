import {
  buildPeaceTerms, describePeaceTerms, pickGrantTarget, planConfederation, resolveSurplus, roundDown
} from '../../../../shared/government/index.js';
import {
  describeRightsDemand, isRightsDemandPulse, planMemberRightsDemand
} from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import {
  findConfederationMembership, findStateFlags, hasActiveBattle, listConfederations
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listRegularStateIds, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { createSimulationStateBudgetTransferRecord } from '../simulationStateBudgetTransferService.js';
import { declareIndependence } from '../confederation/independenceService.js';
import { hasRecentReintegration } from '../../repositories/confederation/secessionSettlementRepository.js';
import { loadJoinTally, requestPlayerVotes } from '../confederation/joinVoteService.js';
import { listKinStandaloneStates } from './foreignKinStates.js';
import { sharesConfederationNation } from './foreignConfederationKinship.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { uprisingAccessionBlock } from '../../repositories/confederation/uprisingConfederationRepository.js';

// Grantovi, konfederacija i sablon mira (REQ-SW-438, REQ-SW-440, REQ-SW-441, REQ-SW-614, REQ-SW-645).

async function planGrants(world, params) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };
  const surplus = resolveSurplus(finance.foreignBalance, finance.foreignMandatory, params.keepTurns);
  const amount = roundDown(Math.min(surplus, Math.max(0, finance.foreignBalance) * params.maxPercent / 100));
  if (amount <= 0) return { actions: [], skipped: [], notes: [`Spoljna kasa nema visak iznad obaveza za ${params.keepTurns} poteza.`] };
  const regular = await listRegularStateIds(world.simulationId);
  const points = await loadLatestArmyPoints(world.simulationId);
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  // Preferirani ciljevi (npr. RS / kin pokret) smiju biti i van susjedstva — dodaj favorite u kandidatsku listu.
  const neighborIds = new Set([...world.neighborsOf(world.stateId)]);
  for (const stateId of goalBias.favorStateScores.keys()) neighborIds.add(Number(stateId));
  const neighbors = [...neighborIds].filter((id) => regular.has(id) && !world.ownStates.has(id) && !world.enemies.has(id))
    .map((id) => ({
      stateId: id,
      name: world.stateNames.get(id) ?? `Drzava ${id}`,
      relation: world.relationOf(world.stateId, id),
      points: points.get(id) ?? 0
    }));
  const target = pickGrantTarget(neighbors, params, goalBias);
  if (!target) return { actions: [], skipped: [], notes: [`Nijedan susjed nema odnos od ${params.minRelation} do ${params.targetRelation}.`] };
  return { actions: [{ target, amount, reason: `Grant ${eur(amount)} drzavi ${target.name} (odnos ${Math.round(target.relation)})` }], skipped: [], notes: [] };
}

async function executeGrants({ simulationId, world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => createSimulationStateBudgetTransferRecord(simulationId, {
      mode: 'grant', amount: action.amount, fromStateId: world.stateId, toStateId: action.target.stateId
    }));
  }
}

async function loadSimulationCalendar(simulationId) {
  const [row] = await all(
    'SELECT start_year, current_year, current_month FROM simulations WHERE id = ?;',
    [simulationId]
  );
  return row ? {
    startYear: Number(row.start_year),
    currentYear: Number(row.current_year),
    currentMonth: Number(row.current_month)
  } : null;
}

async function planRightsDemand(world, membership, params) {
  const calendar = await loadSimulationCalendar(world.simulationId);
  if (!calendar || !isRightsDemandPulse(calendar)) {
    return { action: null, reason: 'Zahtjev za budzet/prava ide u januaru svake druge godine.' };
  }
  const pendingDemand = (await listOpenDecisionsByKind(world.simulationId, 'confederation_rights_demand'))
    .some((decision) => Number(decision.payload.memberId) === world.stateId);
  const membershipRules = await findMemberRules(world.simulationId, world.stateId);
  return planMemberRightsDemand({
    membership: { ...membership, ...membershipRules },
    rules: membershipRules,
    desiredContributionPercent: params.contributionPercent,
    pendingDemand,
    relation: membership.relation
  });
}

async function planConfederationOption(world, params) {
  const self = await findStateFlags(world.simulationId, world.stateId);
  if (self?.isConfederation) return { actions: [], skipped: [], notes: ['Drzava je konfederacija; zahtjeve za pristup rjesava saglasnost.'] };
  const found = await findConfederationMembership(world.simulationId, world.stateId);
  const membership = found
    ? {
      ...found,
      relation: world.relationOf(world.stateId, found.confederationId),
      strength: (await loadMemberStrengths(world.simulationId, found.confederationId)).get(world.stateId)
    }
    : null;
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
    return { actions: [], skipped: [`${decision.reason}: odlozeno, drzava je u aktivnoj bitci.`], notes: [] };
  }
  // Poslije povratka mirom otcjepljenje ceka (Issue #129), ali republika i dalje moze traziti prava.
  const secessionBlocked = decision.action === 'declare_independence'
    && await hasRecentReintegration(world.simulationId, membership.confederationId, world.stateId, await findSimulationTurnNumber(world.simulationId));
  if (decision.action && !secessionBlocked) return { actions: [{ ...decision, membership }], skipped: [], notes: [] };

  if (membership) {
    const demand = await planRightsDemand(world, membership, params);
    if (demand.action === 'rights_demand') {
      return { actions: [{ ...demand, membership }], skipped: [], notes: [] };
    }
    return { actions: [], skipped: [], notes: [secessionBlocked ? 'Otcjepljenje odlozeno: republika je nedavno vracena u konfederaciju mirom.' : demand.reason || decision.reason] };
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
        // Igrac-clanica dobija predlog uslova iz pulsa (REQ-SW-662); AI salje direktno premijeru KF.
        const [owner] = await all(
          'SELECT player_id FROM simulation_states WHERE simulation_id = ? AND id = ?;',
          [simulationId, world.stateId]
        );
        if (owner?.player_id != null) return;
        const request = action.request;
        await withTransaction(() => createPendingDecision({
          simulationId,
          stateId: action.membership.confederationId,
          post: 'foreign',
          optionKey: 'foreign.consent',
          kind: 'confederation_rights_demand',
          payload: {
            memberId: world.stateId,
            memberName: world.stateName,
            confederationName: action.membership.name,
            contributionPercent: request.contributionPercent,
            rules: request.rules,
            currentContributionPercent: action.membership.contributionPercent
          },
          summary: `${world.stateName} trazi od ${action.membership.name}: ${describeRightsDemand(request)}.`,
          visibleTurn: turnNumber
        }));
        return;
      }
      const payload = { memberId: world.stateId, memberName: world.stateName, confederationName: action.target.name, contributionPercent: params.contributionPercent };
      await withTransaction(async () => {
        const decisionId = await createPendingDecision({
          simulationId, stateId: action.target.stateId, post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join', payload,
          summary: `${world.stateName} trazi pristup konfederaciji ${action.target.name} uz doprinos ${params.contributionPercent}%.`,
          visibleTurn: turnNumber
        });
        await requestPlayerVotes(simulationId, { id: decisionId, stateId: action.target.stateId, payload, visibleTurn: turnNumber }, createPendingDecision);
      });
    });
  }
}

async function planPeaceTerms(world, params) {
  return { actions: [], skipped: [], notes: [`Sablon ponude mira premijera: ${describePeaceTerms(buildPeaceTerms(params, params.ceasefireTurns))}.`] };
}

const FOREIGN_SUPPORT_HANDLERS = Object.freeze({
  'foreign.grants': { plan: planGrants, execute: executeGrants },
  'foreign.confederation': { plan: planConfederationOption, execute: executeConfederation },
  'foreign.peaceTerms': { plan: planPeaceTerms, execute: async () => {} }
});

export { FOREIGN_SUPPORT_HANDLERS };
