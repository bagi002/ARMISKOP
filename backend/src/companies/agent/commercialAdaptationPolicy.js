// Komercijalna adaptacija parametara (REQ-SW-692): meki plafon marze, offerRejectRate, selektivnost na cijenu.
import {
  LEARNED_MARGIN_CEILING,
  MARGIN_CLEAR_GAP,
  MIN_REJECT_EVENTS,
  REJECT_RATE_THRESHOLD,
  clampLearnedContractMargin
} from './commercialPolicy.js';

function percent(value) {
  return `${Math.round(Number(value || 0) * 100)}%`;
}

// Deal-parametri i korekcija prema odbijenim ponudama / plafonu ucenja.
function resolveCommercialAdjustments(observations, parameters) {
  const o = observations;
  const adjustments = [];
  const add = (key, direction, reason) => {
    if (!adjustments.some((entry) => entry.key === key)) adjustments.push({ key, direction, reason });
  };

  const rejectEvents = Number(o.rejected || 0) + Number(o.closed || 0);
  const rejectRate = rejectEvents > 0 ? Number(o.rejected || 0) / rejectEvents : 0;
  const offerRejectRate = o.offerRejectRate != null ? Number(o.offerRejectRate) : rejectRate;
  const margin = Number(parameters.minContractMargin || 0);

  if (margin > LEARNED_MARGIN_CEILING + 1e-9) {
    add('minContractMargin', -1, `min marza iznad mekog plafona ucenja (${percent(LEARNED_MARGIN_CEILING)})`);
  }

  if (rejectEvents >= MIN_REJECT_EVENTS && offerRejectRate >= REJECT_RATE_THRESHOLD) {
    add('minContractMargin', -1, `firma odbija ${percent(offerRejectRate)} zahtjeva za ponudu`);
  }

  const acceptance = o.closed >= 3 ? o.signed / o.closed : null;
  const clearAbove = Number(o.avgMarginRate || 0) >= margin + MARGIN_CLEAR_GAP;
  const rejectLow = offerRejectRate < REJECT_RATE_THRESHOLD;
  const nextUp = clampLearnedContractMargin(margin + 0.01);

  if (acceptance !== null && acceptance > 0.75 && clearAbove && rejectLow && nextUp > margin + 1e-9) {
    add('minContractMargin', 1, `visoko prihvatanje (${percent(acceptance)}) uz marzu ${percent(o.avgMarginRate)} ispod plafona`);
  } else if (acceptance !== null && acceptance > 0.75 && clearAbove && !adjustments.some((entry) => entry.key === 'priceAggressiveness')) {
    // Selektivnost ide na cijenu umjesto beskonačnog praga marze.
    add('priceAggressiveness', 1, `visoko prihvatanje (${percent(acceptance)}); selektivnost na cijenu umjesto viseg praga marze`);
  }

  if (acceptance !== null && acceptance < 0.3) {
    add('minContractMargin', -1, `nisko prihvatanje ponuda (${percent(acceptance)})`);
  }

  return adjustments;
}

export { resolveCommercialAdjustments };
