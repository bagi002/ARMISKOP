import { findStatePlayer, listWarParticipantOwners } from '../../repositories/simulationOwnershipRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { normalizeTransferPayload } from '../simulationStateBudgetTransferService.js';
import { normalizeParticipantPayload, normalizePeacePayload } from '../simulationWarService.js';
import { filterAiStates } from './aiStateControl.js';

// Drzava bez igraca nije "preskocena": u modu sa AI drzavama ona je strana koja mora pristati (REQ-SW-574, N1).
function othersOf(playerIds, proposerId) {
  return [...new Set(playerIds.filter((id) => id !== null && id !== proposerId))];
}

function formatAmount(amount) {
  return `${Math.round(amount).toLocaleString('sr-RS')} EUR`;
}

// Kredit tudjoj drzavi trazi pristanak primaoca; grant ide direktno.
async function budgetTransferConsent(simulationId, playerId, body) {
  const transfer = normalizeTransferPayload(body);
  if (transfer.mode !== 'credit') return { requiredPlayerIds: [] };
  const receiver = await findStatePlayer(simulationId, transfer.toStateId);
  const names = await mapStateNames(simulationId);
  return {
    requiredPlayerIds: othersOf([receiver], playerId),
    requiredAiStateIds: await filterAiStates(simulationId, [transfer.toStateId]),
    payload: transfer,
    summary: `Kredit ${formatAmount(transfer.amount)} od ${names.get(transfer.fromStateId)} za ${names.get(transfer.toStateId)}`
      + ` (${transfer.interestPercent}% kamate, ${transfer.installmentCount} rata)`
  };
}

// Tudja drzava na strani predlagaca je saveznik i mora pristati; tudja drzava na suprotnoj strani je napadnuta.
async function warParticipantsConsent(simulationId, playerId, warId, body) {
  const participants = normalizeParticipantPayload(body);
  const owners = await listWarParticipantOwners(simulationId, warId);
  const ownSides = new Set(owners.filter((owner) => owner.active && owner.playerId === playerId).map((owner) => owner.side));
  if (!ownSides.has(participants.side)) return { requiredPlayerIds: [] };
  const statePlayers = await Promise.all(participants.participantIds.map((stateId) => findStatePlayer(simulationId, stateId)));
  const names = await mapStateNames(simulationId);
  const { expectedVersion: _ignored, ...payload } = participants;
  return {
    requiredPlayerIds: othersOf(statePlayers, playerId),
    requiredAiStateIds: await filterAiStates(simulationId, participants.participantIds),
    payload: { warId, ...payload },
    summary: `Ulazak u rat na strani ${participants.side}: ${participants.participantIds.map((id) => names.get(id)).join(', ')}`
  };
}

async function peaceConsent(simulationId, playerId, warId, body) {
  const peace = normalizePeacePayload(body);
  const owners = await listWarParticipantOwners(simulationId, warId);
  const involved = new Set([...peace.signatoryParticipantIds, ...peace.exitingParticipantIds]);
  const involvedOwners = owners.filter((owner) => involved.has(owner.participantId));
  if (!involvedOwners.some((owner) => owner.playerId === playerId)) {
    return { denial: 'Mirovni sporazum možeš predložiti samo kada je bar jedan potpisnik tvoja država.' };
  }
  const { expectedVersion: _ignored, ...rest } = body;
  return {
    requiredPlayerIds: othersOf(involvedOwners.map((owner) => owner.playerId), playerId),
    requiredAiStateIds: await filterAiStates(simulationId, involvedOwners.map((owner) => owner.stateId).filter((id) => id !== null)),
    payload: { warId, body: rest },
    summary: `Mirovni sporazum "${peace.name}"`
  };
}

export { budgetTransferConsent, peaceConsent, warParticipantsConsent };
