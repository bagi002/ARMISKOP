import {
  BUDGET_COMPLIANCE, BUDGET_COMPLIANCE_RESULT, countBudgetRequestMisses, describeBudgetCompliance, describeBudgetMissStreak,
  evaluateBudgetCompliance, resolveBudgetMissPenalty
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { listSimulationBudgetRequests, saveBudgetRequestCompliance } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { settleBudgetRequests } from './budgetRequestOutcomeService.js';

// Provjera ispunjenja budzetskih zahtjeva KF (REQ-SW-876, REQ-SW-877, Issue #345): poslije jednog budzetskog
// ciklusa republike poredi se raspodjela trazenih kasa sa onom pri slanju; neispunjen zahtjev kvari odnos,
// a niz oglusivanja zaredom daje jacu posljedicu. Odbijeni/istekli zahtjevi igraca se ovdje odmah obracunaju.
const COMPLIANCE_KINDS = Object.freeze({
  [BUDGET_COMPLIANCE_RESULT.FULFILLED]: 'confederation_budget_request_fulfilled',
  [BUDGET_COMPLIANCE_RESULT.PARTIAL]: 'confederation_budget_request_partial',
  [BUDGET_COMPLIANCE_RESULT.UNFULFILLED]: 'confederation_budget_request_unfulfilled'
});

function isDue(request, turnNumber) {
  if (request.status !== PENDING_DECISION_STATUS.CONFIRMED || request.payload.compliance) return false;
  if (!request.payload.baselineShares || request.payload.checkTurn === undefined) return false;
  return turnNumber >= Math.max(Number(request.payload.checkTurn), (request.resolvedTurn ?? request.createdTurn) + 1);
}

function resolveDelta(result, misses) {
  if (result === BUDGET_COMPLIANCE_RESULT.UNFULFILLED) return resolveBudgetMissPenalty(BUDGET_COMPLIANCE.relation.unfulfilled, misses);
  return BUDGET_COMPLIANCE.relation[result] ?? 0;
}

async function checkRequest(simulationId, request, earlier, turnNumber) {
  const { payload } = request;
  const evaluation = evaluateBudgetCompliance({
    pots: payload.pots, factors: payload.factors, baselineShares: payload.baselineShares, currentShares: await loadBudgetShares(request.stateId)
  });
  const misses = evaluation.result === BUDGET_COMPLIANCE_RESULT.UNFULFILLED ? countBudgetRequestMisses(earlier) : 0;
  const delta = resolveDelta(evaluation.result, misses);
  const streak = evaluation.result === BUDGET_COMPLIANCE_RESULT.UNFULFILLED ? describeBudgetMissStreak(misses) : '';
  const compliance = { ...evaluation, turn: turnNumber, relationDelta: delta, streak: evaluation.result === BUDGET_COMPLIANCE_RESULT.UNFULFILLED ? misses + 1 : 0 };
  await saveBudgetRequestCompliance(request.id, compliance);
  request.payload = { ...payload, compliance };
  const note = `${describeBudgetCompliance(payload.memberName, payload.pots, evaluation)}${streak}`;
  await applyDiplomacyEvent(simulationId, {
    turn: turnNumber, stateAId: request.stateId, stateBId: Number(payload.confederationId),
    kind: COMPLIANCE_KINDS[evaluation.result], relationDelta: delta, note, refKey: `kf_budget_compliance:${request.id}`
  });
  return `${note} (odnos ${delta > 0 ? '+' : ''}${delta}).`;
}

async function loadMemberSets(simulationId, confederationIds) {
  const sets = new Map();
  for (const id of confederationIds) {
    sets.set(id, new Set((await listConfederationRules(simulationId, id)).map((member) => member.stateId)));
  }
  return sets;
}

// Vraca Map(confederationId -> tekstovi) za izvjestaj premijera KF.
async function checkBudgetRequestCompliance(simulationId, turnNumber) {
  const requests = await listSimulationBudgetRequests(simulationId);
  const byConfederation = new Map();
  requests.forEach((request) => {
    const id = Number(request.payload.confederationId);
    byConfederation.set(id, [...(byConfederation.get(id) ?? []), request]);
  });
  const members = await loadMemberSets(simulationId, [...byConfederation.keys()]);
  const texts = new Map();
  for (const [confederationId, list] of byConfederation) {
    const lines = await settleBudgetRequests(simulationId, list, turnNumber);
    for (const request of list.filter((entry) => isDue(entry, turnNumber))) {
      if (!members.get(confederationId)?.has(request.stateId)) {
        // Republika vise nije clanica: provjera otpada bez posljedice.
        await saveBudgetRequestCompliance(request.id, { result: BUDGET_COMPLIANCE_RESULT.VOID, turn: turnNumber });
        request.payload = { ...request.payload, compliance: { result: BUDGET_COMPLIANCE_RESULT.VOID } };
        continue;
      }
      const earlier = list.filter((entry) => entry.stateId === request.stateId && entry.id < request.id);
      lines.push(await checkRequest(simulationId, request, earlier, turnNumber));
    }
    if (lines.length) texts.set(confederationId, lines);
  }
  return texts;
}

export { COMPLIANCE_KINDS, checkBudgetRequestCompliance };
