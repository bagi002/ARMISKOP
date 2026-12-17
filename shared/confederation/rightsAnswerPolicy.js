import { describeRightsDemand } from './rightsDemandPolicy.js';

// Odgovor KF na predlog uslova clanice (REQ-SW-664).
const RIGHTS_ANSWER_KIND = 'confederation_rights_answer';
const RIGHTS_OUTCOMES = Object.freeze({
  pending: { label: 'Ceka odgovor', tone: 'gold' },
  confirmed: { label: 'Prihvacen', tone: 'green' },
  rejected: { label: 'Odbijen', tone: 'red' },
  expired: { label: 'Istekao bez odgovora', tone: 'neutral' },
  failed: { label: 'Nije sproveden', tone: 'red' }
});

function describeRightsOutcome(status) {
  return RIGHTS_OUTCOMES[status] ?? { label: status, tone: 'neutral' };
}

function describeRightsAnswer(payload) {
  const detail = payload?.detail;
  if (detail?.asked?.length) return [`${detail.headline}. Trazio si: ${detail.asked.join(', ')}.`, payload?.note].filter(Boolean).join(' ');
  return [`Trazio si: ${describeRightsDemand(payload?.request)}.`, payload?.note].filter(Boolean).join(' ');
}

// AI zatvara zahtjev u prvom obracunu poslije slanja; covjek najkasnije u potezu isteka.
function describeRightsWait({ answeredByAi, turnNumber, expiresTurn }) {
  return answeredByAi
    ? `AI premijer odgovara pri prelasku u potez ${Number(turnNumber) + 1}. Odgovor ti stize kao depesa.`
    : `Premijer KF (igrac ili GM) odgovara najkasnije u potezu ${expiresTurn}. Odgovor ili istek roka stize ti kao depesa.`;
}

export { RIGHTS_ANSWER_KIND, describeRightsAnswer, describeRightsOutcome, describeRightsWait };
