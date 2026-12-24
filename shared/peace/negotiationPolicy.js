import { listPeaceBurdens } from '../game/aiStateConsent.js';

// Pregovor o miru (REQ-SW-609): lanac rundi. Ciste funkcije za backend i UI.
// Runda: posiljalac (igrac ili AI drzava) nudi uslove; odgovaraju svi ostali vlasnici potpisnika i drzava koje izlaze
// iz rata (igraci i AI drzave). Prihvatanje svih potpisuje mir, odbijanje zatvara pregovor, kontra pravi novu rundu.
const MAX_PEACE_ROUNDS = 6;
const AI_COUNTER_CEASEFIRE_MONTHS = 12;

const NEGOTIATION_STATUS_LABELS = Object.freeze({
  open: 'U toku', accepted: 'Mir potpisan', rejected: 'Odbijeno', withdrawn: 'Povučeno', failed: 'Nije potpisano', stale: 'Zastarjelo'
});
const ROUND_STATUS_LABELS = Object.freeze({
  pending: 'Čeka odgovor', accepted: 'Prihvaćeno', rejected: 'Odbijeno', countered: 'Kontra-ponuda', withdrawn: 'Povučeno', stale: 'Zastarjelo'
});

function involvedParticipantIds(body) {
  return new Set([...(body?.signatoryParticipantIds ?? []), ...(body?.exitingParticipantIds ?? [])].map(Number));
}

// Ko odgovara na rundu: vlasnici ukljucenih ucesnika osim posiljaoca. owners: [{ participantId, stateId, playerId }],
// aiStateIds: Set drzava bez igraca u modu sa AI drzavama; sender: { playerId } ili { stateId } za AI posiljaoca.
function resolveRoundParties(owners, body, aiStateIds, sender) {
  const involved = involvedParticipantIds(body);
  const players = new Set();
  const aiStates = new Set();
  owners.filter((owner) => involved.has(Number(owner.participantId))).forEach((owner) => {
    if (owner.playerId !== null && owner.playerId !== undefined) {
      if (owner.playerId !== sender.playerId) players.add(Number(owner.playerId));
    } else if (owner.stateId !== null && aiStateIds.has(Number(owner.stateId)) && Number(owner.stateId) !== Number(sender.stateId ?? -1)) {
      aiStates.add(Number(owner.stateId));
    }
  });
  return { requiredPlayerIds: [...players], requiredAiStateIds: [...aiStates] };
}

function currentRound(negotiation) {
  const rounds = negotiation?.rounds ?? [];
  return rounds[rounds.length - 1] ?? null;
}

function isRoundComplete(round) {
  return round.requiredPlayerIds.every((id) => round.approvedPlayerIds.includes(id))
    && round.requiredAiStateIds.every((id) => round.aiApprovedStateIds.includes(id));
}

function canCounterRound(round) {
  return Number(round?.roundNumber ?? MAX_PEACE_ROUNDS) < MAX_PEACE_ROUNDS;
}

// Radnje igraca nad pregovorom (UI i provjera na backendu).
function describeNegotiationActions(negotiation, playerId) {
  const round = currentRound(negotiation);
  const none = { awaitingMe: false, canAccept: false, canReject: false, canCounter: false, canWithdraw: false };
  if (!round || negotiation.status !== 'open' || round.status !== 'pending' || playerId === null || playerId === undefined) return none;
  const id = Number(playerId);
  const awaitingMe = round.requiredPlayerIds.includes(id) && !round.approvedPlayerIds.includes(id);
  return {
    awaitingMe,
    canAccept: awaitingMe,
    canReject: awaitingMe,
    canCounter: awaitingMe && canCounterRound(round),
    canWithdraw: round.senderPlayerId === id
  };
}

// AI kontra-ponuda: uslovi bez tereta za AI drzavu. Zone okupacije ili teritorija na teretu AI -> prekid vatre.
function buildAiCounterBody(body, { aiStateId, participantIds }) {
  const ids = new Set([...participantIds].map(Number));
  const burdens = listPeaceBurdens(body, { aiStateId, participantIds: ids });
  if (!burdens.length) return null;
  const territorial = burdens.includes('predaja teritorije') || burdens.includes('pripajanje okupirane teritorije');
  const clauses = (body.clauses ?? []).filter((clause) => !listPeaceBurdens({ clauses: [clause] }, { aiStateId, participantIds: ids }).length);
  const name = String(body.name ?? 'Mir').replace(/ \(kontra\)$/, '');
  if (territorial || body.scope === 'ceasefire') {
    return {
      ...body, name: `${name} (kontra)`.slice(0, 120), scope: 'ceasefire', exitingParticipantIds: [], clauses: [],
      territorialPrinciple: null, occupationDecisions: [], ceasefireDurationMonths: body.ceasefireDurationMonths ?? AI_COUNTER_CEASEFIRE_MONTHS
    };
  }
  return { ...body, name: `${name} (kontra)`.slice(0, 120), clauses };
}

export {
  AI_COUNTER_CEASEFIRE_MONTHS,
  MAX_PEACE_ROUNDS,
  NEGOTIATION_STATUS_LABELS,
  ROUND_STATUS_LABELS,
  buildAiCounterBody,
  canCounterRound,
  currentRound,
  describeNegotiationActions,
  involvedParticipantIds,
  isRoundComplete,
  resolveRoundParties
};
