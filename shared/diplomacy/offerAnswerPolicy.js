// Odgovor na ponudu koju je poslala drzava igraca (REQ-SW-681): stize kao depesa koja se samo procita.
const OFFER_ANSWER_KIND = 'treaty_offer_answer';
const OFFER_ANSWER_STATUSES = Object.freeze(['accepted', 'rejected', 'expired']);
const OFFER_ANSWER_OUTCOMES = Object.freeze({
  accepted: { label: 'Prihvacena', tone: 'green' },
  rejected: { label: 'Odbijena', tone: 'red' },
  expired: { label: 'Istekla bez odgovora', tone: 'neutral' }
});

function describeOfferOutcome(status) {
  return OFFER_ANSWER_OUTCOMES[status] ?? { label: status, tone: 'neutral' };
}

function describeOfferAnswer(payload) {
  const outcome = describeOfferOutcome(payload?.outcome).label.toLowerCase();
  const head = `${payload?.offerLabel ?? 'Ponuda'} drzavi ${payload?.toName ?? ''}: ${outcome}`.replace(/\s+:/, ':');
  return [`${head} (potez ${payload?.resolvedTurn ?? '?'}).`, payload?.note].filter(Boolean).join(' ');
}

// Poruka posle slanja: AI drzava odgovara u sljedecem obracunu, igrac ili GM najkasnije do roka ponude.
function describeOfferWait(deadlineTurns) {
  return `Ponuda je poslata. AI drzava odgovara u sljedecem obracunu poteza, igrac ili GM najkasnije za ${deadlineTurns} poteza; odgovor ili istek roka stize ti kao depesa.`;
}

export { OFFER_ANSWER_KIND, OFFER_ANSWER_STATUSES, describeOfferAnswer, describeOfferOutcome, describeOfferWait };
