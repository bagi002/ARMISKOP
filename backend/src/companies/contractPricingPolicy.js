import { resolveAdvanceAdjustment } from './contractCashflowPolicy.js';
import { resolveTotalAdjustment, resolveUnitPrice } from './marketPricePolicy.js';

// Ugovorni uslovi (plan 7.5): korekcije se sabiraju, jedan rezim placanja i dinamike po seriji.
const TERM_RULES = Object.freeze({
  delayPerTurn: -0.03,
  delayMax: -0.06,
  fixedDynamics: 0.02,
  flexibleDynamics: -0.01,
  stockReservationPerTurn: 0.005
});

// Avans prema stvarnom trosku finansiranja do roka serije (REQ-SW-191).
function resolvePaymentTerm({ advanceShare, turnsToDue, financingRate }) {
  const advance = Number(advanceShare);
  const value = resolveAdvanceAdjustment({ advanceShare: advance, turnsToDue, financingRate });
  const label = advance >= 0.999 ? '100% unaprijed (finansiranje)' : `avans ${Math.round(advance * 100)}% (finansiranje)`;
  return { value, label };
}

function resolveDynamicsTerm(dynamics) {
  if (dynamics === 'fixed') return { value: TERM_RULES.fixedDynamics, label: 'fiksna dinamika' };
  if (dynamics === 'flexible') return { value: TERM_RULES.flexibleDynamics, label: 'fleksibilna dinamika' };
  return { value: 0, label: 'standardne serije' };
}

// Roba sa stanja nema popust za avans ni odlaganje; rezervacija sa stanja nosi trosak skladista.
function resolveContractTerms(input) {
  const parts = [];

  if (input.fromStock) {
    if (Number(input.reservationTurns) > 0) {
      parts.push({ value: TERM_RULES.stockReservationPerTurn * Number(input.reservationTurns), label: 'rezervacija sa stanja' });
    }
  } else {
    const delayTurns = Math.max(0, Number(input.delayTurns || 0));
    if (delayTurns > 0) {
      parts.push({ value: Math.max(TERM_RULES.delayMax, TERM_RULES.delayPerTurn * delayTurns), label: `odlaganje ${delayTurns} poteza` });
    }
    const dynamics = resolveDynamicsTerm(input.dynamics);
    if (dynamics.value !== 0) parts.push(dynamics);
    const payment = resolvePaymentTerm(input);
    if (payment.value !== 0) parts.push(payment);
  }

  if (Number(input.loyaltyDiscount) > 0) {
    parts.push({ value: -Number(input.loyaltyDiscount), label: 'postojeći korisnik' });
  }

  if (Number(input.negotiatedDiscount) > 0) {
    parts.push({ value: -Number(input.negotiatedDiscount), label: 'dogovoreni ustupak' });
  }

  const limit = Number(input.contractLimit ?? 0.1);
  const raw = parts.reduce((sum, part) => sum + part.value, 0);
  return { value: Number(Math.min(limit, Math.max(-limit, raw)).toFixed(4)), parts };
}

function resolveBatchPricing(baseValue, marketAdjustment, terms, limits) {
  const totalAdjustment = resolveTotalAdjustment(marketAdjustment, terms.value, limits);
  return {
    unitPrice: resolveUnitPrice(baseValue, totalAdjustment),
    baseValue: Number(baseValue),
    marketAdjustment: Number(marketAdjustment),
    termsAdjustment: terms.value,
    totalAdjustment,
    termParts: terms.parts
  };
}

export { TERM_RULES, resolveBatchPricing, resolveContractTerms, resolvePaymentTerm };
