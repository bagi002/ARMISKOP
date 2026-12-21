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

// Rucna budzetska preporuka KF republici (REQ-SW-874, Issue #345/#351): igrac koji vodi KF bira republiku i kase
// (infrastruktura, fabrike, obrazovanje i univerziteti). Isti tok kao automatska preporuka: samo obavjestenje,
// bez odgovora republike. Najvise jedna preporuka po republici u potezu; nova zamjenjuje raniju.
// body: { memberStateId, pots: ['infrastructure' | 'industry' | 'education'], targetShares?: {...}, note?: string }
async function sendManualBudgetRequestRecord(simulationIdValue, stateIdValue, body) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const memberId = Number(body?.memberStateId);
  const members = await listConfederationRules(simulationId, confederation.id);
  const member = members.find((entry) => entry.stateId === memberId);
  if (!member) throw validationError('Drzava nije clanica ove konfederacije.', 'not_member');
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
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const requests = await listConfederationBudgetRequests(simulationId, confederation.id);
  const own = requests.filter((entry) => entry.stateId === memberId);
  const blocked = resolveBlockedReason(own, resolveMemberDelegated(member.contributionPercent), turnNumber);
  if (blocked) throw conflictError(blocked, 'budget_request_blocked');
  const cycleTurns = await loadBudgetCycleTurns(confederation.id);
  const message = await withTransaction(async () => {
    const context = await loadDispatchContext(simulationId);
    const payload = await buildMemberBudgetRequest(simulationId, {
      confederationId: confederation.id, confederationName: confederation.name, member, turnNumber, cycleTurns,
      pots: normalized.pots, manual: true, universityStats: context.universityStats,
      funding: resolveManualFunding(requests, members), targetShares, note: normalizedNote.note
    });
    return dispatchBudgetRequest(simulationId, { payload, turnNumber, known: requests });
  });
  return { ...(await getConfederationBudgetRequestsRecord(simulationId, confederation.id)), message };
}

export { sendManualBudgetRequestRecord };
