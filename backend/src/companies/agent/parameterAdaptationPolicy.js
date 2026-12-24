// Samostalna korekcija parametara prema ponasanju trzista (REQ-SW-170, REQ-SW-692).
import { resolveCommercialAdjustments } from './commercialAdaptationPolicy.js';

const SETTLE_TURNS = 2;
const MIN_CLOSED_NEGOTIATIONS = 3;

function canAdjustParameter(row, turn, runningKeys = new Set()) {
  if (!row || runningKeys.has(row.key)) return false;
  if (Number(row.cooldownUntil ?? -1) > Number(turn)) return false;
  return row.source === 'initial' || Number(turn) - Number(row.updatedTurn ?? -99) >= SETTLE_TURNS;
}

// observations: closed, signed, rejected, offerRejectRate, avgMarginRate, soldOutShare, ...
function resolveParameterAdjustments(observations, parameters) {
  const o = observations;
  const acceptance = o.closed >= MIN_CLOSED_NEGOTIATIONS ? o.signed / o.closed : null;
  const shareFalling = o.shareBefore > 0 && o.shareNow < o.shareBefore * 0.9;
  const percent = (value) => `${Math.round(value * 100)}%`;
  const adjustments = [];
  const add = (key, direction, reason) => {
    if (!adjustments.some((entry) => entry.key === key)) adjustments.push({ key, direction, reason });
  };

  for (const entry of resolveCommercialAdjustments(o, parameters)) {
    add(entry.key, entry.direction, entry.reason);
  }

  if (acceptance !== null && acceptance < 0.35) add('concessionRate', 1, `kupci prihvataju samo ${percent(acceptance)} ponuda`);
  if (acceptance !== null && acceptance > 0.8) add('concessionRate', -1, `kupci prihvataju ${percent(acceptance)} ponuda`);

  if (o.soldOutShare >= 0.3 && !shareFalling) add('priceAggressiveness', 1, `tražnja veća od ponude (${percent(o.soldOutShare)} proizvoda rasprodato)`);
  if (o.overstockShare >= 0.3 && shareFalling) add('priceAggressiveness', -1, 'višak zalihe i pad udjela na tržištu');

  if (o.soldOutShare >= 0.3 && o.holdingCostShare < 0.02) add('stockTargetTurns', 1, 'propuštena prodaja zbog rasprodate zalihe');
  if (o.overstockShare >= 0.3) add('stockTargetTurns', -1, `zaliha bez prodaje kod ${percent(o.overstockShare)} proizvoda`);

  if (o.paymentProblems > 0) add('preferredAdvance', 1, `${o.paymentProblems} ugovora u zastoju plaćanja`);
  if (acceptance !== null && acceptance < 0.35 && o.paymentProblems === 0 && !(parameters.preferredAdvance <= parameters.minimumAdvance)) {
    add('preferredAdvance', -1, 'kupci odbijaju a plaćaju uredno');
  }

  if (o.paymentProblems >= 2) add('minimumAdvance', 1, `${o.paymentProblems} ugovora u zastoju plaćanja`);
  if (acceptance !== null && acceptance < 0.3 && o.paymentProblems === 0 && parameters.preferredAdvance <= parameters.minimumAdvance) {
    add('minimumAdvance', -1, 'avans je na minimumu, a kupci odbijaju i plaćaju uredno');
  }

  return adjustments;
}

export { SETTLE_TURNS, canAdjustParameter, resolveParameterAdjustments };
