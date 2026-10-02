import { REJECTION_REASONS } from './negotiationStrategyPolicy.js';

// Kontraponuda drzave: korekcija tacno jednog parametra (REQ-SW-178).
const COUNTER_PARAMETERS = Object.freeze({
  quantity: 'Kolicina',
  advanceShare: 'Avans',
  deliveryByTurn: 'Rok isporuke',
  requestedDiscount: 'Popust',
  scheduleKind: 'Dinamika isporuke'
});

const SHARE_TOLERANCE = 0.005;

function percent(value) {
  return `${Math.round(Number(value) * 1000) / 10}%`;
}

// Rok kao udaljenost od tekuceg poteza; apsolutni broj poteza nije korisna informacija za kupca.
function formatTurnDistance(turn, currentTurn) {
  const offset = Number(turn) - Number(currentTurn);
  if (!Number.isFinite(offset) || offset === 0) return 'ovaj potez';
  const count = Math.abs(offset);
  const word = count % 10 === 1 && count % 100 !== 11 ? 'potez' : 'poteza';
  return offset > 0 ? `za ${count} ${word}` : `prije ${count} ${word}`;
}

function formatCounter(counter, currentTurn) {
  const label = COUNTER_PARAMETERS[counter.parameter] ?? counter.parameter;
  if (counter.parameter === 'quantity') return `${label} ${counter.value} kom`;
  if (counter.parameter === 'deliveryByTurn') return `${label} ${formatTurnDistance(counter.value, currentTurn)}`;
  if (counter.parameter === 'scheduleKind') return `${label}: ${counter.value === 'all_at_once' ? 'sve odjednom' : 'serije kako se proizvedu'}`;
  return `${label} ${percent(counter.value)}`;
}

// Trazeni parametar postaje obavezan; ostale dotadasnje zelje firma sme korigovati.
function applyCounter(negotiation, counter) {
  const desired = { ...negotiation.desired };
  let quantity = negotiation.quantity;
  if (counter.parameter === 'quantity') quantity = counter.value;
  else desired[counter.parameter] = counter.value;
  return { quantity, desired };
}

function satisfiesCounter(pkg, counter) {
  switch (counter.parameter) {
    case 'quantity':
      return pkg.quantity === counter.value;
    case 'advanceShare':
      return Math.abs(pkg.advanceShare - counter.value) <= SHARE_TOLERANCE;
    case 'deliveryByTurn':
      return pkg.lastDeliveryTurn != null && pkg.lastDeliveryTurn <= counter.value;
    case 'scheduleKind':
      return counter.value !== 'all_at_once' || new Set(pkg.batches.map((batch) => batch.dueTurn)).size === 1;
    default:
      // Popust se primenjuje na sve pakete iste racunice.
      return true;
  }
}

// minimumAdvance: najmanji avans uz koji je posao izvodljiv sa minimalnom marzom (REQ-SW-191);
// termLimited: avans je podignut jer serije prelaze kreditni rok klase kupca (REQ-SW-195).
function resolveCounterRejection(counter, { buyerTerms, maxDiscount = 0, minimumAdvance = null, termLimited = false }) {
  switch (counter.parameter) {
    case 'advanceShare':
      if (buyerTerms?.prepayOnly && counter.value < 1) return { code: 'BUYER_RISK', message: REJECTION_REASONS.BUYER_RISK };
      if (counter.value < Number(buyerTerms?.minAdvance ?? 0) - SHARE_TOLERANCE) {
        return { code: 'ADVANCE', message: `${REJECTION_REASONS.ADVANCE} Najmanje ${percent(buyerTerms.minAdvance)}.` };
      }
      if (termLimited && minimumAdvance !== null && counter.value < minimumAdvance - SHARE_TOLERANCE) {
        return {
          code: 'TERM_ADVANCE',
          message: `Isporuke prelaze kreditni rok vase klase (${buyerTerms.maxTermTurns} poteza); avans mora pokriti trosak tih serija, najmanje ${percent(minimumAdvance)}.`
        };
      }
      if (minimumAdvance !== null && counter.value < minimumAdvance - SHARE_TOLERANCE) {
        return { code: 'FINANCING', message: `Uz avans ${percent(counter.value)} kompanija ne moze finansirati proizvodnju; najmanje ${percent(minimumAdvance)}.` };
      }
      return { code: 'PRICE', message: 'Uz trazeni avans posao nema minimalnu marzu ni uz izmjenu drugih uslova.' };
    case 'quantity':
      return { code: 'CAPACITY', message: 'Trazenu kolicinu kompanija ne moze isporuciti ni uz kasniji rok ili vecu uplatu.' };
    case 'deliveryByTurn':
      return { code: 'TERM', message: 'Do trazenog roka kompanija ne moze isporuciti nijednu isplativu kolicinu.' };
    case 'scheduleKind':
      return { code: 'TERM', message: 'Kompanija ne moze predati cijelu kolicinu u jednom terminu.' };
    default:
      return {
        code: 'PRICE',
        message: maxDiscount > 0
          ? `Trazeni popust nije moguc; najveci popust uz minimalnu marzu je ${percent(maxDiscount)}.`
          : REJECTION_REASONS.PRICE
      };
  }
}

export { COUNTER_PARAMETERS, applyCounter, formatCounter, formatTurnDistance, resolveCounterRejection, satisfiesCounter };
