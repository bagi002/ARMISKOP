import {
  BUDGET_REQUEST, countBudgetRequestMisses, describeBudgetMissStreak, describeRequestPots, resolveBudgetMissPenalty
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';

// Ishod budzetskog zahtjeva KF (REQ-SW-858): prihvatanje +2, oglusivanje -3; svako prethodno oglusivanje
// zaredom (odbijen/istekao ili neispunjen zahtjev) pojacava kaznu (REQ-SW-877, Issue #345).
const ACCEPTED_KIND = 'confederation_budget_request_accepted';
const IGNORED_KIND = 'confederation_budget_request_ignored';

// Raniji zahtjevi iste KF istoj republici (za niz oglusivanja).
async function listEarlierRequests(simulationId, request, known = null) {
  const requests = known ?? await listConfederationBudgetRequests(simulationId, request.payload.confederationId);
  return requests.filter((entry) => entry.stateId === request.stateId && entry.id < request.id);
}

// Trag u istoriji odnosa i hronici; ref_key cuva da se posljedica primijeni samo jednom po zahtjevu.
async function recordBudgetRequestOutcome(simulationId, request, accepted, turn, known = null) {
  const { confederationId, confederationName, memberName, pots } = request.payload;
  const misses = accepted ? 0 : countBudgetRequestMisses(await listEarlierRequests(simulationId, request, known));
  const delta = accepted ? BUDGET_REQUEST.relation.accepted : resolveBudgetMissPenalty(BUDGET_REQUEST.relation.ignored, misses);
  const streak = accepted ? '' : describeBudgetMissStreak(misses);
  const applied = await applyDiplomacyEvent(simulationId, {
    turn,
    stateAId: request.stateId,
    stateBId: Number(confederationId),
    kind: accepted ? ACCEPTED_KIND : IGNORED_KIND,
    relationDelta: delta,
    note: accepted
      ? `${memberName} preuzima ${describeRequestPots(pots)} na zahtjev KF ${confederationName}`
      : `${memberName} se oglusila o budzetski zahtjev KF ${confederationName}${streak}`,
    refKey: `kf_budget_request:${request.id}`
  });
  if (!applied) return null;
  return accepted
    ? `${memberName} prihvata budzetski zahtjev (odnos +${delta}).`
    : `${memberName} se oglusila o budzetski zahtjev${streak} (odnos ${delta}).`;
}

// Izvrsilac potvrde igraca/GM-a (odluka na cekanju).
async function executeConfederationBudgetRequest(simulationId, decision, turnNumber) {
  return (await recordBudgetRequestOutcome(simulationId, decision, true, turnNumber))
    ?? `Republika preuzima ${describeRequestPots(decision.payload?.pots)}.`;
}

// Odbijeni ili istekli zahtjevi igraca dobijaju posljedicu u sljedecem ciklusu KF ili pri provjeri poteza.
async function settleBudgetRequests(simulationId, requests, turnNumber) {
  const texts = [];
  for (const request of requests) {
    if (request.status === PENDING_DECISION_STATUS.PENDING || request.status === PENDING_DECISION_STATUS.FAILED) continue;
    const accepted = request.status === PENDING_DECISION_STATUS.CONFIRMED;
    const text = await recordBudgetRequestOutcome(simulationId, request, accepted, request.resolvedTurn ?? turnNumber, requests);
    if (text) texts.push(text);
  }
  return texts;
}

export { ACCEPTED_KIND, IGNORED_KIND, executeConfederationBudgetRequest, listEarlierRequests, recordBudgetRequestOutcome, settleBudgetRequests };
