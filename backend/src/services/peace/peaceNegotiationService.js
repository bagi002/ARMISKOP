import { loadSecessionSettlement } from '../../repositories/confederation/secessionSettlementRepository.js';
import {
  canCounterRound, currentRound, describeNegotiationActions, involvedParticipantIds, isRoundComplete, resolveRoundParties
} from '../../../../shared/peace/negotiationPolicy.js';
import { all } from '../../config/database.js';
import {
  closeNegotiation, closeRound, findNegotiation, insertNegotiation, insertRound, listOpenNegotiations, saveRoundApprovals
} from '../../repositories/peace/peaceNegotiationRepository.js';
import { listWarParticipantOwners } from '../../repositories/simulationOwnershipRepository.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { createPeaceAgreementRecord, normalizePeacePayload } from '../simulationWarService.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { admitUprisingSettlement } from './uprisingSettlementService.js';

// Pregovor o miru (REQ-SW-609): otvaranje, prihvatanje, odbijanje, kontra-ponuda i povlacenje; prihvatanje svih potpisuje mir.

function forbidden(message) {
  return Object.assign(new Error(message), { statusCode: 403 });
}

async function currentTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

async function isWarActive(simulationId, warId) {
  const [row] = await all('SELECT status FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [simulationId, warId]);
  return row?.status === 'active';
}

// Uslovi runde: ista pravila kao mirovni sporazum; verzija rata se ne pamti jer pregovor traje vise poteza.
function cleanBody(body) {
  const { expectedVersion: _ignored, ...rest } = normalizePeacePayload(body);
  return rest;
}

async function loadParties(simulationId, warId) {
  return { owners: await listWarParticipantOwners(simulationId, warId), aiStateIds: await listAiControlledStateIds(simulationId) };
}

// Drzava u ime koje igrac salje rundu: prva njegova ukljucena drzava.
function playerSenderState(owners, body, playerId) {
  const involved = involvedParticipantIds(body);
  return owners.find((owner) => involved.has(owner.participantId) && owner.playerId === playerId)?.stateId ?? null;
}

async function addRound(simulationId, negotiationId, { roundNumber, warId, body, sender, mediator = false }) {
  const { owners, aiStateIds } = await loadParties(simulationId, warId);
  const parties = resolveRoundParties(owners, body, aiStateIds, mediator ? {} : sender);
  await insertRound(negotiationId, {
    roundNumber, senderStateId: sender.stateId, senderPlayerId: sender.playerId ?? null, body, ...parties, createdTurn: await currentTurn(simulationId)
  });
  return parties;
}

// Igrac otvara pregovor; null kada niko drugi ne mora pristati (tada mir ide direktno kao do sada).
async function openPlayerNegotiation(simulationId, warId, playerId, rawBody) {
  const body = cleanBody(rawBody);
  await loadSecessionSettlement(simulationId, warId, body);
  const { owners, aiStateIds } = await loadParties(simulationId, warId);
  const senderStateId = playerSenderState(owners, body, playerId);
  if (senderStateId === null) throw forbidden('Mir mozes predloziti samo kada je bar jedan potpisnik tvoja drzava.');
  const sender = { playerId, stateId: senderStateId };
  const parties = resolveRoundParties(owners, body, aiStateIds, sender);
  if (!parties.requiredPlayerIds.length && !parties.requiredAiStateIds.length) return null;
  const negotiationId = await insertNegotiation(simulationId, warId, await currentTurn(simulationId));
  await addRound(simulationId, negotiationId, { roundNumber: 1, warId, body, sender });
  return findNegotiation(simulationId, negotiationId);
}

// AI drzava nudi mir drzavi igraca (REQ-SW-609); null kada nijedan igrac ne odgovara.
async function openAiNegotiation(simulationId, warId, senderStateId, rawBody) {
  const body = cleanBody(rawBody);
  await loadSecessionSettlement(simulationId, warId, body);
  const { owners, aiStateIds } = await loadParties(simulationId, warId);
  const sender = { playerId: null, stateId: senderStateId };
  if (!resolveRoundParties(owners, body, aiStateIds, sender).requiredPlayerIds.length) return null;
  const negotiationId = await insertNegotiation(simulationId, warId, await currentTurn(simulationId));
  await addRound(simulationId, negotiationId, { roundNumber: 1, warId, body, sender });
  return findNegotiation(simulationId, negotiationId);
}

async function finish(simulationId, negotiation, round, { roundStatus, status, message = null, note = null }) {
  const turn = await currentTurn(simulationId);
  await closeRound(round.id, { status: roundStatus, note, turn });
  await closeNegotiation(negotiation.id, { status, resultMessage: message, turn });
}

// Svi su prihvatili: potpis mira istim putem kao mirovni sporazum; greska (npr. promijenjeno stanje rata) = failed.
// Rjesenje konfederacije uz mir prima ustanike u konfederaciju (REQ-SW-796).
async function signRound(simulationId, negotiation, round) {
  try {
    await createPeaceAgreementRecord(simulationId, negotiation.warId, round.body);
    const admitted = await admitUprisingSettlement(simulationId, round);
    const message = `Mir potpisan: ${round.body.name}.${admitted ? ` ${admitted}` : ''}`;
    await finish(simulationId, negotiation, round, { roundStatus: 'accepted', status: 'accepted', message });
  } catch (error) {
    await finish(simulationId, negotiation, round, { roundStatus: 'accepted', status: 'failed', message: error.message });
  }
}

// Odobrenje runde (igrac ili AI); kada su svi pristali, mir se potpisuje.
async function approveRound(simulationId, negotiation, round, approval) {
  const next = {
    ...round,
    approvedPlayerIds: [...new Set([...round.approvedPlayerIds, ...(approval.playerId ? [approval.playerId] : [])])],
    aiApprovedStateIds: [...new Set([...round.aiApprovedStateIds, ...(approval.stateId ? [approval.stateId] : [])])]
  };
  await saveRoundApprovals(round.id, next);
  if (isRoundComplete(next)) await signRound(simulationId, negotiation, next);
}

async function rejectRound(simulationId, negotiation, round, message) {
  await finish(simulationId, negotiation, round, { roundStatus: 'rejected', status: 'rejected', message, note: message });
}

// Kontra-ponuda: tekuca runda se zatvara kao "countered", nova runda ide ostalim stranama.
async function counterRound(simulationId, negotiation, round, { body, sender, note }) {
  await closeRound(round.id, { status: 'countered', note, turn: await currentTurn(simulationId) });
  const parties = await addRound(simulationId, negotiation.id, { roundNumber: round.roundNumber + 1, warId: negotiation.warId, body, sender });
  if (!parties.requiredPlayerIds.length && !parties.requiredAiStateIds.length) {
    const fresh = await findNegotiation(simulationId, negotiation.id);
    await signRound(simulationId, fresh, currentRound(fresh));
  }
}

// Otvoren pregovor ciji rat vise nije aktivan je zastario.
async function ensureNegotiationLive(simulationId, negotiation) {
  if (negotiation.status !== 'open') throw conflictError('Pregovor je vec zatvoren.', 'negotiation_closed');
  if (await isWarActive(simulationId, negotiation.warId)) return;
  const round = currentRound(negotiation);
  await finish(simulationId, negotiation, round, { roundStatus: 'stale', status: 'stale', message: 'Rat vise nije aktivan.' });
  throw conflictError('Rat vise nije aktivan; pregovor je zatvoren.', 'negotiation_stale');
}

async function loadForAction(simulationId, warId, negotiationId) {
  const negotiation = await findNegotiation(simulationId, negotiationId);
  if (!negotiation || negotiation.warId !== Number(warId)) throw notFoundError('Pregovor nije pronadjen.', 'negotiation_not_found');
  await ensureNegotiationLive(simulationId, negotiation);
  return negotiation;
}

async function playerName(simulationId, playerId) {
  const [row] = await all('SELECT name FROM simulation_players WHERE simulation_id = ? AND id = ?;', [simulationId, playerId]);
  return row?.name ?? `Igrac ${playerId}`;
}

// Radnja igraca: accept | reject | counter | withdraw.
async function answerNegotiation(simulationId, warId, negotiationId, playerId, action, rawBody = null) {
  const negotiation = await loadForAction(simulationId, warId, negotiationId);
  const round = currentRound(negotiation);
  const allowed = describeNegotiationActions(negotiation, playerId);
  if (action === 'withdraw') {
    if (!allowed.canWithdraw) throw forbidden('Povuci mozes samo svoju ponudu koja ceka odgovor.');
    await finish(simulationId, negotiation, round, { roundStatus: 'withdrawn', status: 'withdrawn', message: 'Ponuda je povucena.' });
  } else if (!allowed.awaitingMe) {
    throw forbidden('Ova ponuda ne ceka tvoj odgovor.');
  } else if (action === 'accept') {
    await approveRound(simulationId, negotiation, round, { playerId });
  } else if (action === 'reject') {
    await rejectRound(simulationId, negotiation, round, `${await playerName(simulationId, playerId)} odbija ponudu.`);
  } else if (action === 'counter') {
    if (!canCounterRound(round)) throw conflictError('Ovo je posljednja runda: ponudu mozes samo prihvatiti ili odbiti.', 'negotiation_last_round');
    const body = cleanBody(rawBody);
    await loadSecessionSettlement(simulationId, warId, body);
    const { owners } = await loadParties(simulationId, negotiation.warId);
    const stateId = playerSenderState(owners, body, playerId) ?? playerSenderState(owners, round.body, playerId);
    await counterRound(simulationId, negotiation, round, { body, sender: { playerId, stateId }, note: 'Kontra-ponuda igraca.' });
  } else {
    throw conflictError('Nepoznata radnja pregovora.', 'negotiation_action');
  }
  return findNegotiation(simulationId, negotiation.id);
}

// Obracun poteza: pregovori ratova koji su se u medjuvremenu zavrsili postaju zastarjeli.
async function closeStaleNegotiations(simulationId) {
  const closed = [];
  for (const negotiation of await listOpenNegotiations(simulationId)) {
    if (await isWarActive(simulationId, negotiation.warId)) continue;
    await finish(simulationId, negotiation, currentRound(negotiation), { roundStatus: 'stale', status: 'stale', message: 'Rat vise nije aktivan.' });
    closed.push(negotiation.id);
  }
  return closed;
}

export {
  addRound,
  answerNegotiation,
  approveRound,
  closeStaleNegotiations,
  counterRound,
  openAiNegotiation,
  openPlayerNegotiation,
  rejectRound
};
