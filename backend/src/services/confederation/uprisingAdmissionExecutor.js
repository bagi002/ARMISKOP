import { normalizeMandateParams, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { findConfederationMembership } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { insertPendingDecision, listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { conflictError } from '../warErrors.js';
import { requestPlayerVotes } from './joinVoteService.js';

// Ustanici prihvataju ponudu prijema konfederacije (REQ-SW-806): nastaje zahtjev za pristup konfederaciji
// (initiative) i ide na glasanje clanica po REQ-SW-797. Bez pendingDecisionService (kruzni import izvrsilaca).

async function createDecision({ visibleTurn, ...decision }) {
  return insertPendingDecision({ ...decision, createdTurn: visibleTurn, expiresTurn: resolvePendingExpiry(visibleTurn) });
}

// decision.stateId su ustanici; payload nosi konfederaciju koja nudi prijem.
async function executeAdmissionOffer(simulationId, decision, turnNumber) {
  const { confederationId, confederationName, memberId, memberName } = decision.payload;
  const rebelId = Number(memberId);
  if (await findConfederationMembership(simulationId, rebelId)) throw conflictError('Drzava je vec clanica konfederacije.', 'confederation_member_exists');
  if (await areStatesAtWar(simulationId, Number(confederationId), rebelId)) {
    throw conflictError('Drzava je u ratu sa konfederacijom.', 'confederation_at_war');
  }
  const open = await listOpenDecisionsByKind(simulationId, 'confederation_join');
  if (open.some((entry) => Number(entry.payload.memberId) === rebelId)) return 'Zahtjev za pristup vec ceka odgovor.';
  // Doprinos koji bi ustanici sami ponudili pri pristupu: ekonomska pravila se ne mijenjaju (kao REQ-SW-796).
  const option = await loadMandateOptionState(rebelId, 'foreign.confederation', 'foreign');
  const { contributionPercent } = normalizeMandateParams('foreign.confederation', option.params);
  const payload = { memberId: rebelId, memberName, confederationName, contributionPercent, initiative: true, offerDecisionId: decision.id };
  const joinId = await createDecision({
    simulationId, stateId: Number(confederationId), post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join', payload,
    summary: `${memberName} prihvata ponudu prijema u konfederaciju ${confederationName} uz doprinos ${contributionPercent}%.`,
    visibleTurn: turnNumber
  });
  await requestPlayerVotes(simulationId, { id: joinId, stateId: Number(confederationId), payload, visibleTurn: turnNumber }, createDecision);
  return `Ponuda prihvacena: prijem u konfederaciju ${confederationName} ide na glasanje clanica.`;
}

export { executeAdmissionOffer };
