// Sabloni mirovnih uslova (REQ-SW-438): ponuda premijera i ocjena uslova ponude koja stigne.
const PEACE_TEMPLATES = Object.freeze({
  1: { key: 'ceasefire', label: 'Prekid vatre' },
  2: { key: 'status_quo', label: 'Mir status quo (granice prije rata)' },
  3: { key: 'keep_occupied', label: 'Mir "zadrzi okupirano"' }
});

// Uslovi ponude iz parametara opcije foreign.peaceTerms; bez opcije prekid vatre premijera.
function buildPeaceTerms(params, fallbackCeasefireTurns) {
  if (!params) return { template: 'ceasefire', ceasefireTurns: fallbackCeasefireTurns, reparationsPercent: 0, reparationsTurns: 0 };
  const template = PEACE_TEMPLATES[params.template]?.key ?? 'ceasefire';
  return {
    template,
    ceasefireTurns: params.ceasefireTurns,
    reparationsPercent: template === 'ceasefire' ? 0 : params.reparationsPercent,
    reparationsTurns: params.reparationsTurns
  };
}

function describePeaceTerms(terms) {
  const label = Object.values(PEACE_TEMPLATES).find((entry) => entry.key === terms.template)?.label ?? 'Prekid vatre';
  const parts = [terms.template === 'ceasefire' ? `${label} na ${terms.ceasefireTurns} poteza` : label];
  if (terms.reparationsPercent > 0) parts.push(`reparacije ${terms.reparationsPercent}% bruto prihoda ${terms.reparationsTurns} poteza`);
  return parts.join(', ');
}

// Ocjena primaoca: weHold = celije protivnika koje drzimo, theyHold = nase celije koje drzi protivnik.
// Vraca { verdict: 'favorable' | 'acceptable' | 'reject', reason }; premijer ima konacnu odluku.
function evaluatePeaceTerms(terms, { weHold, theyHold, weLost }, params) {
  if (terms.reparationsPercent >= params.acceptReparationsPercent) {
    return { verdict: 'favorable', reason: `reparacije ${terms.reparationsPercent}% bruto prihoda` };
  }
  if (terms.template === 'keep_occupied' && params.rejectKeepOccupied && theyHold > weHold && !weLost) {
    return { verdict: 'reject', reason: `"zadrzi okupirano" a protivnik drzi vise (${theyHold} prema ${weHold} celija)` };
  }
  if (terms.template === 'status_quo' && theyHold > weHold) {
    return { verdict: 'favorable', reason: `status quo vraca nase celije (${theyHold})` };
  }
  if (terms.template === 'keep_occupied' && weHold > theyHold) {
    return { verdict: 'favorable', reason: `zadrzavamo ${weHold} celija protivnika` };
  }
  return { verdict: 'acceptable', reason: describePeaceTerms(terms) };
}

export { PEACE_TEMPLATES, buildPeaceTerms, describePeaceTerms, evaluatePeaceTerms };
