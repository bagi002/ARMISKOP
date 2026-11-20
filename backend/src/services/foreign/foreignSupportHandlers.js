import {
  buildPeaceTerms, describePeaceTerms, pickGrantTarget, planConfederation, resolveSurplus, roundDown
} from '../../../../shared/government/index.js';
import {
  findConfederationMembership, findStateFlags, hasActiveBattle, listConfederations, updateConfederationContribution
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listRegularStateIds, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { loadFinanceState } from '../finance/financeContext.js';
import { createSimulationStateBudgetTransferRecord } from '../simulationStateBudgetTransferService.js';
import { declareIndependence } from '../confederation/independenceService.js';

// Grantovi, konfederacija i sablon mira (REQ-SW-438, REQ-SW-440, REQ-SW-441).
async function planGrants(world, params) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };
  const surplus = resolveSurplus(finance.foreignBalance, finance.foreignMandatory, params.keepTurns);
  const amount = roundDown(Math.min(surplus, Math.max(0, finance.foreignBalance) * params.maxPercent / 100));
  if (amount <= 0) return { actions: [], skipped: [], notes: [`Spoljna kasa nema visak iznad obaveza za ${params.keepTurns} poteza.`] };
  const regular = await listRegularStateIds(world.simulationId);
  const points = await loadLatestArmyPoints(world.simulationId);
  const neighbors = [...world.neighborsOf(world.stateId)].filter((id) => regular.has(id) && !world.ownStates.has(id) && !world.enemies.has(id))
    .map((id) => ({ stateId: id, name: world.stateNames.get(id) ?? `Drzava ${id}`, relation: world.relationOf(world.stateId, id), points: points.get(id) ?? 0 }));
  const target = pickGrantTarget(neighbors, params);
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

async function planConfederationOption(world, params) {
  const self = await findStateFlags(world.simulationId, world.stateId);
  if (self?.isConfederation) return { actions: [], skipped: [], notes: ['Drzava je konfederacija; zahtjeve za pristup rjesava saglasnost.'] };
  const found = await findConfederationMembership(world.simulationId, world.stateId);
  const membership = found ? { ...found, relation: world.relationOf(world.stateId, found.confederationId) } : null;
  const candidates = (await listConfederations(world.simulationId)).filter((entry) => !world.enemies.has(entry.id))
    .map((entry) => ({ stateId: entry.id, name: entry.name, relation: world.relationOf(world.stateId, entry.id) }));
  const pendingJoin = (await listOpenDecisionsByKind(world.simulationId, 'confederation_join')).some((decision) => Number(decision.payload.memberId) === world.stateId);
  const decision = planConfederation({ membership, candidates, pendingJoin }, params);
  if (!decision.action) return { actions: [], skipped: [], notes: [decision.reason] };
  if (decision.action === 'declare_independence' && await hasActiveBattle(world.simulationId, world.stateId)) {
    return { actions: [], skipped: [`${decision.reason}: odlozeno, drzava je u aktivnoj bitci.`], notes: [] };
  }
  return { actions: [{ ...decision, membership }], skipped: [], notes: [] };
}

async function executeConfederation({ simulationId, world, plan, params, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      if (action.action === 'declare_independence') {
        await declareIndependence(simulationId, world.stateId);
        return;
      }
      if (action.action === 'contribution') {
        await withTransaction(() => updateConfederationContribution(simulationId, world.stateId, params.contributionPercent));
        return;
      }
      await withTransaction(() => createPendingDecision({
        simulationId, stateId: action.target.stateId, post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join',
        payload: { memberId: world.stateId, memberName: world.stateName, confederationName: action.target.name, contributionPercent: params.contributionPercent },
        summary: `${world.stateName} trazi pristup konfederaciji ${action.target.name} uz doprinos ${params.contributionPercent}%.`,
        visibleTurn: turnNumber
      }));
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
