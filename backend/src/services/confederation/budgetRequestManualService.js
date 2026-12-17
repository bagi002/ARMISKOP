import { normalizeRequestPots, resolveMemberDelegated } from '../../../../shared/confederation/index.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, validationError } from '../warErrors.js';
import { buildMemberBudgetRequest, loadBudgetCycleTurns } from './budgetRequestPayloadService.js';
import { getConfederationBudgetRequestsRecord, loadConfederation, resolveBlockedReason } from './budgetRequestRecordService.js';
import { dispatchBudgetRequest, loadDispatchContext } from './confederationBudgetRequestService.js';

// Rucni budzetski zahtjev KF republici (REQ-SW-874, Issue #345): igrac koji vodi KF bira republiku i kase
// (infrastruktura, fabrike, obrazovanje i univerziteti). Isti tok kao automatski zahtjev: AI republika odmah
// odlucuje, igrac/GM odgovara kroz odluke na cekanju. Jedan zahtjev po republici dok se prethodni ne razrijesi.
// body: { memberStateId, pots: ['infrastructure' | 'industry' | 'education'] }
async function sendManualBudgetRequestRecord(simulationIdValue, stateIdValue, body) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const memberId = Number(body?.memberStateId);
  const member = (await listConfederationRules(simulationId, confederation.id)).find((entry) => entry.stateId === memberId);
  if (!member) throw validationError('Drzava nije clanica ove konfederacije.', 'not_member');
  const normalized = normalizeRequestPots(body?.pots);
  if (normalized.error) throw validationError(normalized.error, 'invalid_pots');
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const own = (await listConfederationBudgetRequests(simulationId, confederation.id)).filter((entry) => entry.stateId === memberId);
  const blocked = resolveBlockedReason(own, resolveMemberDelegated(member.contributionPercent), turnNumber);
  if (blocked) throw conflictError(blocked, 'budget_request_blocked');
  const cycleTurns = await loadBudgetCycleTurns(confederation.id);
  const message = await withTransaction(async () => {
    const context = await loadDispatchContext(simulationId);
    const payload = await buildMemberBudgetRequest(simulationId, {
      confederationId: confederation.id, confederationName: confederation.name, member, turnNumber, cycleTurns,
      pots: normalized.pots, manual: true, universityStats: context.universityStats
    });
    return dispatchBudgetRequest(simulationId, { payload, member, turnNumber, ...context });
  });
  return { ...(await getConfederationBudgetRequestsRecord(simulationId, confederation.id)), message };
}

export { sendManualBudgetRequestRecord };
