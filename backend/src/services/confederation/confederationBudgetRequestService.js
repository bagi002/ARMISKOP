import {
  BUDGET_REQUEST_KIND, decideBudgetRequest, describeBudgetRequest
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { insertPendingDecision, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import {
  ACCEPTED_KIND, IGNORED_KIND, executeConfederationBudgetRequest, recordBudgetRequestOutcome, settleBudgetRequests
} from './budgetRequestOutcomeService.js';
import { buildMemberBudgetRequest, loadUniversityStats } from './budgetRequestPayloadService.js';

// Zahtjevi KF republikama za njihove budzete (REQ-SW-856..858, Issue #337). Salju se kada premijer KF
// primijeni budzet ili rucno iz panela KF (REQ-SW-874, Issue #345); AI premijer republike odmah odlucuje,
// igrac/GM odgovara kroz odluke na cekanju.
async function answersByAi(simulationId, memberId, aiStates) {
  if (aiStates.has(memberId)) return true;
  return Boolean((await loadMandateOptionState(memberId, 'premier.budget', 'premier')).enabled);
}

async function sendRequest(simulationId, payload, turnNumber) {
  const id = await insertPendingDecision({
    simulationId, stateId: payload.memberId, post: 'premier', optionKey: 'premier.budget', kind: BUDGET_REQUEST_KIND,
    payload, summary: describeBudgetRequest(payload), createdTurn: turnNumber, expiresTurn: resolvePendingExpiry(turnNumber)
  });
  return { id, stateId: payload.memberId, status: PENDING_DECISION_STATUS.PENDING, createdTurn: turnNumber, payload };
}

// Upis zahtjeva i odmah odgovor AI republike; vraca tekst za izvjestaj premijera KF.
async function dispatchBudgetRequest(simulationId, { payload, member, turnNumber, aiStates, relationOf }) {
  const request = await sendRequest(simulationId, payload, turnNumber);
  if (!(await answersByAi(simulationId, member.stateId, aiStates))) {
    return `Budzetski zahtjev poslat republici ${member.name}; ceka odgovor do poteza ${resolvePendingExpiry(turnNumber)}.`;
  }
  const answer = decideBudgetRequest({
    relation: relationOf(member.stateId, payload.confederationId), independenceDesire: member.independenceDesire, powerBias: member.powerBias
  });
  const status = answer.accept ? PENDING_DECISION_STATUS.CONFIRMED : PENDING_DECISION_STATUS.REJECTED;
  await resolvePendingDecision(request.id, { status, turnNumber, note: `Premijer republike: ${answer.reason}.` });
  const outcome = await recordBudgetRequestOutcome(simulationId, { ...request, status }, answer.accept, turnNumber);
  return `${describeBudgetRequest(payload)} Odgovor: ${answer.reason}.${outcome ? ` ${outcome}` : ''}`;
}

async function loadDispatchContext(simulationId) {
  return {
    aiStates: await listAiControlledStateIds(simulationId),
    relationOf: await loadRelationLookup(simulationId),
    universityStats: await loadUniversityStats(simulationId)
  };
}

// Vraca tekstove za izvjestaj premijera KF.
async function sendConfederationBudgetRequests({ simulationId, confederationId, confederationName, turnNumber, cycleTurns }) {
  const previous = await listConfederationBudgetRequests(simulationId, confederationId);
  const texts = await settleBudgetRequests(simulationId, previous, turnNumber);
  const open = new Set(previous.filter((entry) => entry.status === PENDING_DECISION_STATUS.PENDING).map((entry) => entry.stateId));
  const context = await loadDispatchContext(simulationId);
  for (const member of await listConfederationRules(simulationId, confederationId)) {
    if (open.has(member.stateId)) continue;
    const payload = await buildMemberBudgetRequest(simulationId, {
      confederationId, confederationName, member, turnNumber, cycleTurns, universityStats: context.universityStats
    });
    if (!payload) continue;
    texts.push(await dispatchBudgetRequest(simulationId, { payload, member, turnNumber, ...context }));
  }
  return texts;
}

export {
  ACCEPTED_KIND, IGNORED_KIND, dispatchBudgetRequest, executeConfederationBudgetRequest, loadDispatchContext,
  recordBudgetRequestOutcome, sendConfederationBudgetRequests, settleBudgetRequests
};
