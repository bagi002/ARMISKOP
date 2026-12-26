// Zivotni ciklus proizvoda (plan 6.5): nijedna faza ne brise robu automatski.
const PHASE_LABELS = Object.freeze({
  development: 'U razvoju',
  trial: 'Probna serija',
  growth: 'Rast',
  maturity: 'Zrelost',
  decline: 'Opadanje',
  clearance: 'Rasprodaja',
  archived: 'Arhiva'
});

function resolveForecastTrend(previousTrend, previousForecast, nextForecast) {
  const before = Number(previousForecast || 0);
  const after = Number(nextForecast || 0);
  const trend = Number(previousTrend || 0);

  if (after < before * 0.97) return trend < 0 ? trend - 1 : -1;
  if (after > before * 1.03) return trend > 0 ? trend + 1 : 1;
  return 0;
}

// Zaostatak mora biti strogo veci od praga; razlika pocetnih nivoa (0,1) zbog zaokruzivanja ne sme odluciti fazu.
const TECH_GAP_DECLINE = 0.1 + 1e-6;

// Opadanje bez povratka: uspavan proizvod sa naslednikom ili bez narudzbine dvostruko duze od praga uspavanosti (REQ-SW-223).
// Posljednji model kategorije koju firma ne napusta ceka nasljednika (REQ-SW-1490).
function shouldRetire(input) {
  if (!input.dormant || input.isLastModel) return false;
  return Boolean(input.successorLaunched) || Number(input.turnsWithoutOrders) >= 2 * Number(input.dormantTurns || 8);
}

function resolveLifecyclePhase(input) {
  const phase = input.phase;
  const age = Number(input.currentTurn) - Number(input.launchedTurn ?? input.currentTurn);

  if (phase === 'archived') return 'archived';
  if (phase === 'clearance' || input.productionStatus === 'stopped') {
    return input.freeStock <= 0 && !input.hasObligations ? 'archived' : 'clearance';
  }
  // Firma bez ijedne linije u kategoriji ne moze da proizvodi: proizvod ide u rasprodaju (REQ-SW-223).
  if (input.hasLines === false) return 'clearance';
  if (phase === 'trial') {
    if (input.trialSoldShare >= 0.5 || input.hasSignedContract) return 'growth';
    return age >= 4 ? 'decline' : 'trial';
  }
  if (phase === 'decline' && shouldRetire(input)) return 'clearance';
  if (input.successorLaunched || Number(input.techGap) >= TECH_GAP_DECLINE) return 'decline';
  // Uspavan proizvod (bez narudzbine 8 poteza) je u opadanju dok ne dobije narudzbinu (REQ-SW-186).
  if (input.dormant) return 'decline';
  // Iz opadanja nazad u zrelost samo uz stvarne narudzbine; neuspela proba ne dobija spekulativnu zalihu (REQ-SW-223).
  if (phase === 'decline') {
    return input.hasSignedContract && (Number(input.forecastTrend) >= 2 || !input.losingShare) ? 'maturity' : 'decline';
  }
  if (Number(input.forecastTrend) <= -3 && input.losingShare) return 'decline';
  if (phase === 'growth' && age >= 8 && Math.abs(Number(input.forecastTrend)) <= 1) return 'maturity';
  return phase === 'growth' || phase === 'maturity' ? phase : 'maturity';
}

export { PHASE_LABELS, resolveForecastTrend, resolveLifecyclePhase };
