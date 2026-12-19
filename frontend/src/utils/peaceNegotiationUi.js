import { SECESSION_OUTCOMES } from '../../../shared/confederation/index.js';
import { MAX_PEACE_ROUNDS, NEGOTIATION_STATUS_LABELS, ROUND_STATUS_LABELS } from '../../../shared/peace/negotiationPolicy.js';

// Natpisi na ekranu sa dijakriticima (REQ-SW-958); zajednicke oznake u shared/ ostaju iste jer ih koristi i server.
const SCREEN_NEGOTIATION_LABELS = Object.freeze({ ...NEGOTIATION_STATUS_LABELS, withdrawn: 'Povučeno' });
const SCREEN_ROUND_LABELS = Object.freeze({ ...ROUND_STATUS_LABELS, pending: 'Čeka odgovor', accepted: 'Prihvaćeno', withdrawn: 'Povučeno' });

// Pregovori o miru u UI-ju (REQ-SW-609): koraci lanca rundi, sazetak uslova i popunjavanje carobnjaka za kontra-ponudu.

const SCOPE_LABELS = Object.freeze({ ceasefire: 'Prekid vatre', partial: 'Djelimican mir', comprehensive: 'Sveobuhvatan mir' });
const PRINCIPLE_LABELS = Object.freeze({
  exchange: 'razmjena okupiranog', uti_possidetis: 'zadržava se osvojeno', status_quo_ante: 'vraćanje okupiranog', manual: 'ručno po zonama'
});

// Uslovi runde -> pocetno stanje carobnjaka mira (isti oblik koji carobnjak salje).
function bodyToPeaceForm(body) {
  if (!body) return null;
  return {
    draft: {
      name: body.name ?? '',
      description: body.description ?? '',
      scope: body.scope ?? 'partial',
      ceasefireDurationMonths: body.ceasefireDurationMonths ?? 6,
      territorialPrinciple: body.territorialPrinciple ?? 'exchange',
      ...(body.secessionOutcome ? { secessionOutcome: body.secessionOutcome } : {})
    },
    signatoryIds: [...(body.signatoryParticipantIds ?? [])].map(Number),
    exitingIds: [...(body.exitingParticipantIds ?? [])].map(Number),
    clauses: [...(body.clauses ?? [])],
    occupationDecisions: [...(body.occupationDecisions ?? [])]
  };
}

// Kratki opis uslova: obim, trajanje prekida vatre, ko izlazi, teritorija i broj odredbi.
function describeRoundTerms(body, participantName = (id) => `#${id}`) {
  const lines = [SCOPE_LABELS[body?.scope] ?? 'Mir'];
  if (body?.secessionOutcome) lines.push(SECESSION_OUTCOMES[body.secessionOutcome]);
  if (body?.scope === 'ceasefire' && body.ceasefireDurationMonths) lines.push(`traje ${body.ceasefireDurationMonths} mjeseci`);
  if (body?.exitingParticipantIds?.length) lines.push(`iz rata izlazi: ${body.exitingParticipantIds.map(participantName).join(', ')}`);
  if (body?.territorialPrinciple) lines.push(`teritorija: ${PRINCIPLE_LABELS[body.territorialPrinciple] ?? body.territorialPrinciple}`);
  lines.push(`odredbi: ${body?.clauses?.length ?? 0}`);
  return lines.join(' · ');
}

// Ko jos treba da odgovori na rundu: igraci po imenu, AI drzave sa napomenom da odlucuju na kraju poteza.
function describeRoundWaiting(round, players = []) {
  const playerNames = new Map(players.map((player) => [Number(player.id), player.name]));
  const waitingPlayers = round.requiredPlayerIds.filter((id) => !round.approvedPlayerIds.includes(id)).map((id) => playerNames.get(id) ?? `Igrač ${id}`);
  const waitingAi = (round.requiredAiStates ?? []).filter((state) => !state.approved).map((state) => state.name);
  return { players: waitingPlayers, aiStates: waitingAi };
}

// Koraci za panel: "Runda N: <ko> nudi / salje kontra-ponudu", status i uslovi.
function buildRoundSteps(negotiation, participantName) {
  return (negotiation?.rounds ?? []).map((round) => ({
    key: round.id,
    title: `Runda ${round.roundNumber}: ${round.senderStateName} ${round.roundNumber === 1 ? 'nudi' : 'šalje kontra-ponudu'}`,
    name: round.body?.name ?? '',
    terms: describeRoundTerms(round.body, participantName),
    status: round.status,
    statusLabel: SCREEN_ROUND_LABELS[round.status] ?? round.status,
    note: round.note,
    isCurrent: round.status === 'pending'
  }));
}

function negotiationStatusLabel(status) {
  return SCREEN_NEGOTIATION_LABELS[status] ?? status;
}

// Rok pregovora kao tekst: tekuća runda od najviše MAX_PEACE_ROUNDS; posljednja runda nema kontra-ponudu.
function describeRoundDeadline(round) {
  const number = Number(round?.roundNumber) || 1;
  return number >= MAX_PEACE_ROUNDS ? `Runda ${number} od ${MAX_PEACE_ROUNDS} · posljednja` : `Runda ${number} od ${MAX_PEACE_ROUNDS}`;
}

const STATUS_TONES = Object.freeze({ open: 'gold', accepted: 'green', rejected: 'red', withdrawn: 'neutral', failed: 'red', stale: 'neutral' });

function negotiationTone(status) {
  return STATUS_TONES[status] ?? 'neutral';
}

// Otvoreni pregovori prvi, zatim najnoviji.
function sortNegotiations(negotiations) {
  return [...(negotiations ?? [])].sort((left, right) => Number(right.status === 'open') - Number(left.status === 'open') || right.id - left.id);
}

export {
  bodyToPeaceForm,
  buildRoundSteps,
  describeRoundDeadline,
  describeRoundTerms,
  describeRoundWaiting,
  negotiationStatusLabel,
  negotiationTone,
  sortNegotiations
};
