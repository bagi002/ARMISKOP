// Ucenje procena koje racuna kod (plan 10.1): prihvatanje paketa, preferencije kupaca, tezine signala, alfa.
const ACCEPTANCE_PRIOR = Object.freeze({ a: 2, b: 2 });
const ACCEPTANCE_WINDOW = 32;
const PREFERENCE_STEP = 0.05;

function resolveAcceptance(estimate) {
  const a = Number(estimate?.a ?? ACCEPTANCE_PRIOR.a);
  const b = Number(estimate?.b ?? ACCEPTANCE_PRIOR.b);
  const samples = Number(estimate?.samples ?? 0);
  const learned = a / Math.max(0.0001, a + b);
  const weight = Math.min(1, samples / 4);
  return { probability: Number((weight * learned + (1 - weight) * 0.5).toFixed(4)), samples };
}

// Jedan pregovor daje jedan konacan uzorak; najvise 32 poslednja uzorka (klizni prozor).
function updateAcceptance(estimate, accepted) {
  const history = [...(estimate?.history ?? []), accepted ? 1 : 0].slice(-ACCEPTANCE_WINDOW);
  const wins = history.reduce((sum, value) => sum + value, 0);
  return {
    a: ACCEPTANCE_PRIOR.a + wins,
    b: ACCEPTANCE_PRIOR.b + history.length - wins,
    samples: history.length,
    history
  };
}

// Preferencije kupaca: izabrana ponuda naspram proseka dostupnih u kategoriji (cena po moci, moc, rok).
function updatePreferences(estimate, chosen, averages) {
  const weights = { price: Number(estimate?.price ?? 0.5), power: Number(estimate?.power ?? 0.5), lead: Number(estimate?.lead ?? 0.3) };
  const clampWeight = (value) => Math.min(2, Math.max(-1, value));
  const relative = (value, average) => (Number(average) > 0 ? (Number(value) - Number(average)) / Number(average) : 0);

  weights.price = clampWeight(weights.price + PREFERENCE_STEP * -relative(chosen.pricePerPoint, averages.pricePerPoint) * 4);
  weights.power = clampWeight(weights.power + PREFERENCE_STEP * relative(chosen.power, averages.power) * 4);
  weights.lead = clampWeight(weights.lead + PREFERENCE_STEP * -relative(chosen.leadTime + 1, averages.leadTime + 1) * 2);
  return { ...weights, samples: Number(estimate?.samples ?? 0) + 1 };
}

function buyersPreferPrice(preferences) {
  return Number(preferences?.samples ?? 0) >= 8 && Number(preferences.price) > Number(preferences.power) + 0.1;
}

// Paralelne senke: tekuca vrednost i +-korak; greske se sabiraju na periodima pune dostupnosti.
function updateShadowErrors(tracker, forecasts, observed) {
  const next = { low: Number(tracker?.low ?? 0), mid: Number(tracker?.mid ?? 0), high: Number(tracker?.high ?? 0), n: Number(tracker?.n ?? 0) };
  next.low += Math.abs(Number(forecasts.low) - Number(observed));
  next.mid += Math.abs(Number(forecasts.mid) - Number(observed));
  next.high += Math.abs(Number(forecasts.high) - Number(observed));
  next.n += 1;
  return next;
}

// Promena samo uz najmanje 4 uzorka i >= 10% manju gresku kandidata.
function resolveShadowDecision(tracker) {
  if (!tracker || Number(tracker.n) < 4) return 0;
  const best = Math.min(tracker.low, tracker.high);
  if (best > Number(tracker.mid) * 0.9) return 0;
  return tracker.low <= tracker.high ? -1 : 1;
}

// Kalibracija optimizma: EWMA odnosa stvarno/ocekivano; logicke granice (katalog) primenjuje upis parametra.
function updateOptimism(current, realizedRatio) {
  const next = 0.75 * Number(current ?? 1) + 0.25 * Number(realizedRatio);
  return Number(next.toFixed(4));
}

export {
  buyersPreferPrice,
  resolveAcceptance,
  resolveShadowDecision,
  updateAcceptance,
  updateOptimism,
  updatePreferences,
  updateShadowErrors
};
