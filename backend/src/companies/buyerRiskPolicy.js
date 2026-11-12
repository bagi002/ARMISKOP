// Privatna ocena kupca po firmi (plan 6.11): Beta pouzdanost placanja, pokrivenost i klasa uslova.
const BUYER_CLASS_LABELS = Object.freeze({ A: 'A - pouzdan', B: 'B - oprez', C: 'C - rizican', D: 'D - samo unaprijed' });

import { resolveReputationRisk } from '../../../shared/diplomacy/index.js';

// Javni rizik 0..1: zaostaci obaveza prema prihodu, neplacene rate prema budzetu i prihodu, UN zabrana
// i reputacija drzave ispod pocetne (REQ-SW-363).
// Trosenje budzeta nije rizik: drzava bez obaveza nema rizik likvidnosti (REQ-SW-194).
function resolvePublicRisk({ budget, income, overdueObligations, contractObligations = 0, sanctioned, reputation = null }) {
  const turnIncome = Math.max(1, Number(income || 0));
  const debtRisk = Math.min(1, Number(overdueObligations || 0) / turnIncome);
  const capacity = Math.max(1, Math.max(0, Number(budget || 0)) + 2 * Math.max(0, Number(income || 0)));
  const liquidityRisk = 0.5 * Math.min(1, Math.max(0, Number(contractObligations || 0)) / capacity);
  const sanctionRisk = sanctioned ? 1 : 0;
  return Number(Math.min(1, 0.5 * debtRisk + 0.3 * liquidityRisk + 0.2 * sanctionRisk + resolveReputationRisk(reputation)).toFixed(4));
}

function createInitialRating(publicRisk) {
  return { alpha: 4, beta: 1 + 4 * Math.min(1, Math.max(0, Number(publicRisk || 0))) };
}

function resolvePaymentProbability(rating) {
  const alpha = Number(rating?.alpha ?? 4);
  const beta = Number(rating?.beta ?? 1);
  return Number((alpha / Math.max(0.0001, alpha + beta)).toFixed(4));
}

// Dogadjaji placanja: na vreme +a, kasni +b, neplaceno posle tolerancije +2b, otkaz kupca +b.
function updateRating(rating, eventType) {
  const next = { alpha: Number(rating?.alpha ?? 4), beta: Number(rating?.beta ?? 1) };
  if (eventType === 'paid') next.alpha += 1;
  if (eventType === 'late') next.beta += 1;
  if (eventType === 'missed') next.beta += 2;
  if (eventType === 'buyer_cancel') next.beta += 1;
  return next;
}

function resolveCoverage(futureObligations, budget, income) {
  const capacity = Math.max(1, Number(budget || 0) + 2 * Number(income || 0));
  return Number(futureObligations || 0) / capacity;
}

// UN (trezor UN vojski) je institucionalni kupac: uvek klasa A i visoka pouzdanost placanja (REQ-SW-207).
const UN_PAYMENT_PROBABILITY = 0.98;

function resolveGuaranteedProbability(buyer, probability) {
  return buyer?.isUnEntity ? Math.max(Number(probability), UN_PAYMENT_PROBABILITY) : Number(probability);
}

// Svaki korak strogoce (1,0) pomera pragove pouzdanosti za 0,05; granice strogoce su u katalogu parametara.
function resolveBuyerClass(probability, coverage, strictness = 0, { guaranteed = false } = {}) {
  if (guaranteed) return 'A';
  const shift = Number(strictness || 0) * 0.05;
  const p = Number(probability);
  const c = Number(coverage);
  if (p >= 0.9 + shift && c <= 0.5) return 'A';
  if (p >= 0.8 + shift && c <= 0.8) return 'B';
  if (p >= 0.65 + shift && c <= 1) return 'C';
  return 'D';
}

function resolveClassTerms(buyerClass, minimumAdvance) {
  const base = Math.min(1, Math.max(0, Number(minimumAdvance ?? 0.3)));
  if (buyerClass === 'A') return { minAdvance: base, maxInstallments: 4, maxTermTurns: 12, prepayOnly: false };
  if (buyerClass === 'B') return { minAdvance: Math.min(1, base + 0.1), maxInstallments: 3, maxTermTurns: 8, prepayOnly: false };
  if (buyerClass === 'C') return { minAdvance: Math.min(1, base + 0.2), maxInstallments: 2, maxTermTurns: 4, prepayOnly: false };
  return { minAdvance: 1, maxInstallments: 0, maxTermTurns: 2, prepayOnly: true };
}

export {
  BUYER_CLASS_LABELS,
  UN_PAYMENT_PROBABILITY,
  createInitialRating,
  resolveBuyerClass,
  resolveGuaranteedProbability,
  resolveClassTerms,
  resolveCoverage,
  resolvePaymentProbability,
  resolvePublicRisk,
  updateRating
};
