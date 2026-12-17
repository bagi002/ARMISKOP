import {
  BUDGET_REQUEST, BUDGET_REQUEST_KIND, buildBudgetRequest, decideBudgetRequest, describeBudgetRequest
} from '../../../../shared/confederation/budgetRequestPolicy.js';
import { PENDING_DECISION_STATUS, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { applyDiplomacyEvent, loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { insertPendingDecision, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';

// Zahtjevi KF republikama za njihove budzete (REQ-SW-856..858, Issue #337). Salju se kada premijer KF
// primijeni budzet; AI premijer republike odmah odlucuje, igrac/GM odgovara kroz odluke na cekanju.
const ACCEPTED_KIND = 'confederation_budget_request_accepted';
const IGNORED_KIND = 'confederation_budget_request_ignored';

// Trag u istoriji odnosa i hronici; ref_key cuva da se posljedica primijeni samo jednom po zahtjevu.
async function recordBudgetRequestOutcome(simulationId, request, accepted, turn) {
  const { confederationId, confederationName, memberName } = request.payload;
  const applied = await applyDiplomacyEvent(simulationId, {
    turn,
    stateAId: request.stateId,
    stateBId: Number(confederationId),
    kind: accepted ? ACCEPTED_KIND : IGNORED_KIND,
    relationDelta: accepted ? BUDGET_REQUEST.relation.accepted : BUDGET_REQUEST.relation.ignored,
    note: accepted
      ? `${memberName} preuzima infrastrukturu i fabrike na zahtjev KF ${confederationName}`
      : `${memberName} se oglusila o budzetski zahtjev KF ${confederationName}`,
    refKey: `kf_budget_request:${request.id}`
  });
  if (!applied) return null;
  return accepted
    ? `${memberName} prihvata budzetski zahtjev (odnos +${BUDGET_REQUEST.relation.accepted}).`
    : `${memberName} se oglusila o budzetski zahtjev (odnos ${BUDGET_REQUEST.relation.ignored}).`;
}

// Izvrsilac potvrde igraca/GM-a (odluka na cekanju).
async function executeConfederationBudgetRequest(simulationId, decision, turnNumber) {
  return (await recordBudgetRequestOutcome(simulationId, decision, true, turnNumber))
    ?? 'Republika preuzima infrastrukturu i fabrike.';
}

// Odbijeni ili istekli zahtjevi igraca dobijaju posljedicu u sljedecem ciklusu KF.
async function settleBudgetRequests(simulationId, requests, turnNumber) {
  const texts = [];
  for (const request of requests) {
    if (request.status === PENDING_DECISION_STATUS.PENDING || request.status === PENDING_DECISION_STATUS.FAILED) continue;
    const accepted = request.status === PENDING_DECISION_STATUS.CONFIRMED;
    const text = await recordBudgetRequestOutcome(simulationId, request, accepted, request.resolvedTurn ?? turnNumber);
    if (text) texts.push(text);
  }
  return texts;
}

async function answersByAi(simulationId, memberId, aiStates) {
  if (aiStates.has(memberId)) return true;
  return Boolean((await loadMandateOptionState(memberId, 'premier.budget', 'premier')).enabled);
}

async function sendRequest(simulationId, payload, turnNumber) {
  const id = await insertPendingDecision({
    simulationId, stateId: payload.memberId, post: 'premier', optionKey: 'premier.budget', kind: BUDGET_REQUEST_KIND,
    payload, summary: describeBudgetRequest(payload), createdTurn: turnNumber, expiresTurn: resolvePendingExpiry(turnNumber)
  });
  return { id, stateId: payload.memberId, payload };
}

// Vraca tekstove za izvjestaj premijera KF.
async function sendConfederationBudgetRequests({ simulationId, confederationId, confederationName, turnNumber, cycleTurns }) {
  const previous = await listConfederationBudgetRequests(simulationId, confederationId);
  const texts = await settleBudgetRequests(simulationId, previous, turnNumber);
  const open = new Set(previous.filter((entry) => entry.status === PENDING_DECISION_STATUS.PENDING).map((entry) => entry.stateId));
  const aiStates = await listAiControlledStateIds(simulationId);
  const relationOf = await loadRelationLookup(simulationId);
  for (const member of await listConfederationRules(simulationId, confederationId)) {
    if (open.has(member.stateId)) continue;
    const payload = buildBudgetRequest({
      confederationId, confederationName, memberId: member.stateId, memberName: member.name,
      contributionPercent: member.contributionPercent, turnNumber, cycleTurns
    });
    if (!payload) continue;
    const request = await sendRequest(simulationId, payload, turnNumber);
    if (!(await answersByAi(simulationId, member.stateId, aiStates))) {
      texts.push(`Budzetski zahtjev poslat republici ${member.name}; ceka odgovor do poteza ${resolvePendingExpiry(turnNumber)}.`);
      continue;
    }
    const answer = decideBudgetRequest({
      relation: relationOf(member.stateId, confederationId), independenceDesire: member.independenceDesire, powerBias: member.powerBias
    });
    await resolvePendingDecision(request.id, {
      status: answer.accept ? PENDING_DECISION_STATUS.CONFIRMED : PENDING_DECISION_STATUS.REJECTED,
      turnNumber, note: `Premijer republike: ${answer.reason}.`
    });
    const outcome = await recordBudgetRequestOutcome(simulationId, request, answer.accept, turnNumber);
    texts.push(`${describeBudgetRequest(payload)} Odgovor: ${answer.reason}.${outcome ? ` ${outcome}` : ''}`);
  }
  return texts;
}

export {
  ACCEPTED_KIND, IGNORED_KIND, executeConfederationBudgetRequest, recordBudgetRequestOutcome,
  sendConfederationBudgetRequests, settleBudgetRequests
};
