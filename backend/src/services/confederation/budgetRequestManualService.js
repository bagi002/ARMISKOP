import {
  normalizeRecommendationNote, normalizeRequestPots, resolveMemberDelegated
} from '../../../../shared/confederation/index.js';
import { validateBudgetShares } from '../../../../shared/economy/stateBudgetPolicy.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, validationError } from '../warErrors.js';
import { buildMemberBudgetRequest, loadBudgetCycleTurns } from './budgetRequestPayloadService.js';
import { getConfederationBudgetRequestsRecord, loadConfederation, resolveBlockedReason } from './budgetRequestRecordService.js';
import { dispatchBudgetRequest, loadDispatchContext, resolveManualFunding } from './confederationBudgetRequestService.js';

// Rucna budzetska preporuka KF jednoj republici ili svim spremnim republikama (REQ-SW-874, REQ-SW-1344, REQ-SW-1346):
// isti tok kao automatska preporuka (bez odgovora republike). Najvise jedna preporuka po republici u potezu.
// body: { memberStateId?, sendToAll?, pots: ['infrastructure' | 'industry' | 'education'], targetShares?: {...}, note?: string }
function parseManualRequestBody(body) {
  const normalized = normalizeRequestPots(body?.pots);
  if (normalized.error) throw validationError(normalized.error, 'invalid_pots');
  let targetShares = null;
  if (body?.targetShares !== undefined && body?.targetShares !== null) {
    const validatedShares = validateBudgetShares(body.targetShares);
    if (validatedShares.error) throw validationError(validatedShares.error, 'invalid_target_shares');
    targetShares = validatedShares.shares;
  }
  const normalizedNote = normalizeRecommendationNote(body?.note);
  if (normalizedNote.error) throw validationError(normalizedNote.error, 'invalid_note');
  return { pots: normalized.pots, targetShares, note: normalizedNote.note };
}

function formatBulkMessage(sent, skipped) {
  const noun = sent.length === 1 ? 'republiku' : sent.length < 5 ? 'republike' : 'republika';
  const sentNames = sent.map((entry) => entry.name).join(', ');
  const base = `Poslata ista preporuka za ${sent.length} ${noun}: ${sentNames}.`;
  if (!skipped.length) return base;
  const skippedNames = skipped.map((entry) => entry.name).join(', ');
  return `${base} Preskočeno (${skipped.length}): ${skippedNames}.`;
}

async function sendToAllMembers(simulationId, confederation, members, requests, turnNumber, input) {
  const eligible = [];
  const skipped = [];
  for (const member of members) {
    const own = requests.filter((entry) => entry.stateId === member.stateId);
    const reason = resolveBlockedReason(own, resolveMemberDelegated(member.contributionPercent), turnNumber);
    if (reason) skipped.push({ stateId: member.stateId, name: member.name, reason });
    else eligible.push(member);
  }
  if (!eligible.length) {
    throw conflictError('Nijedna republika trenutno ne može primiti novu preporuku u ovom potezu.', 'budget_request_blocked');
  }
  const cycleTurns = await loadBudgetCycleTurns(confederation.id);
  const sent = await withTransaction(async () => {
    const context = await loadDispatchContext(simulationId);
    const funding = resolveManualFunding(requests, members);
    const dispatched = [];
    for (const member of eligible) {
      const payload = await buildMemberBudgetRequest(simulationId, {
        confederationId: confederation.id, confederationName: confederation.name, member, turnNumber, cycleTurns,
        pots: input.pots, manual: true, universityStats: context.universityStats,
        funding, targetShares: input.targetShares, note: input.note
      });
      if (!payload) {
        skipped.push({ stateId: member.stateId, name: member.name, reason: 'Republika daje KF bar 85% prihoda, pa nema šta da preuzme.' });
        continue;
      }
      const summary = await dispatchBudgetRequest(simulationId, { payload, turnNumber, known: requests });
      dispatched.push({ stateId: member.stateId, name: member.name, summary });
    }
    return dispatched;
  });
  if (!sent.length) {
    throw conflictError('Nijedna republika trenutno ne može primiti novu preporuku u ovom potezu.', 'budget_request_blocked');
  }
  const message = formatBulkMessage(sent, skipped);
  return {
    ...(await getConfederationBudgetRequestsRecord(simulationId, confederation.id)),
    message,
    sentCount: sent.length,
    skippedCount: skipped.length,
    skipped
  };
}

async function sendManualBudgetRequestRecord(simulationIdValue, stateIdValue, body) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const members = await listConfederationRules(simulationId, confederation.id);
  const input = parseManualRequestBody(body);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const requests = await listConfederationBudgetRequests(simulationId, confederation.id);
  if (body?.sendToAll) return sendToAllMembers(simulationId, confederation, members, requests, turnNumber, input);
  const memberId = Number(body?.memberStateId);
  const member = members.find((entry) => entry.stateId === memberId);
  if (!member) throw validationError('Drzava nije clanica ove konfederacije.', 'not_member');
  const own = requests.filter((entry) => entry.stateId === memberId);
  const blocked = resolveBlockedReason(own, resolveMemberDelegated(member.contributionPercent), turnNumber);
  if (blocked) throw conflictError(blocked, 'budget_request_blocked');
  const cycleTurns = await loadBudgetCycleTurns(confederation.id);
  const message = await withTransaction(async () => {
    const context = await loadDispatchContext(simulationId);
    const payload = await buildMemberBudgetRequest(simulationId, {
      confederationId: confederation.id, confederationName: confederation.name, member, turnNumber, cycleTurns,
      pots: input.pots, manual: true, universityStats: context.universityStats,
      funding: resolveManualFunding(requests, members), targetShares: input.targetShares, note: input.note
    });
    return dispatchBudgetRequest(simulationId, { payload, turnNumber, known: requests });
  });
  return { ...(await getConfederationBudgetRequestsRecord(simulationId, confederation.id)), message };
}

export { sendManualBudgetRequestRecord };
