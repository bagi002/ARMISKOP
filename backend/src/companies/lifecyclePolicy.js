// Zivotni ciklus proizvoda (plan 6.5): nijedna faza ne brise robu automatski.
const PHASE_LABELS = Object.freeze({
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

function resolveLifecyclePhase(input) {
  const phase = input.phase;
  const age = Number(input.currentTurn) - Number(input.launchedTurn ?? input.currentTurn);

  if (phase === 'archived') return 'archived';
  if (phase === 'clearance' || input.productionStatus === 'stopped') {
    return input.freeStock <= 0 && !input.hasObligations ? 'archived' : 'clearance';
  }
  if (phase === 'trial') {
    if (input.trialSoldShare >= 0.5 || input.hasSignedContract) return 'growth';
    return age >= 4 ? 'decline' : 'trial';
  }
  if (input.successorLaunched || Number(input.techGap) >= 0.1) return 'decline';
  // Uspavan proizvod (bez narudzbine 8 poteza) je u opadanju dok ne dobije narudzbinu (REQ-SW-186).
  if (input.dormant) return 'decline';
  // Pad prognoze je opadanje samo ako proizvod gubi udeo dok traznja kategorije ne pada (plan 6.5).
  if (phase === 'decline') return Number(input.forecastTrend) >= 2 || !input.losingShare ? 'maturity' : 'decline';
  if (Number(input.forecastTrend) <= -3 && input.losingShare) return 'decline';
  if (phase === 'growth' && age >= 8 && Math.abs(Number(input.forecastTrend)) <= 1) return 'maturity';
  return phase === 'growth' || phase === 'maturity' ? phase : 'maturity';
}

export { PHASE_LABELS, resolveForecastTrend, resolveLifecyclePhase };
