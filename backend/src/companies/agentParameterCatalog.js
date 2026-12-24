// Katalog parametara agenta (plan 9.4). min/max su jedine granice: logicki smislene vrednosti koje bi stvaran
// direktor firme mogao da postavi (nema uskih raspona ni raspona firme). Agent menja vrednost samo za jedan step.
// changedBy: 'code' (uci kod: senke i kalibracija), 'agent' (korekcija prema trzistu i eksperimenti), 'gm' (samo GM).
const AGENT_PARAMETERS = Object.freeze([
  { key: 'forecastAlpha', label: 'Brzina prognoze', initial: 0.25, min: 0.05, max: 0.9, step: 0.05, changedBy: 'code' },
  { key: 'stockTargetTurns', label: 'Ciljna slobodna zaliha (poteza)', initial: 1.5, min: 0, max: 8, step: 0.25, changedBy: 'agent' },
  { key: 'speculativeStockTurns', label: 'Špekulativna zaliha po signalima', initial: 0.5, min: 0, max: 4, step: 0.25, changedBy: 'agent' },
  { key: 'signalWarWeight', label: 'Težina signala rata', initial: 0.2, min: -1, max: 2, step: 0.05, changedBy: 'code' },
  { key: 'signalBudgetWeight', label: 'Težina signala budžeta', initial: 0, min: -1, max: 2, step: 0.05, changedBy: 'code' },
  { key: 'priceAggressiveness', label: 'Cjenovni stav (minus jeftinije, plus skuplje)', initial: 0, min: -5, max: 5, step: 0.25, changedBy: 'agent' },
  { key: 'minNewProductionMargin', label: 'Min marža nove proizvodnje', initial: 0.1, min: 0, max: 0.6, step: 0.01, changedBy: 'agent' },
  { key: 'minContractMargin', label: 'Min marža ugovora', initial: 0.08, min: 0, max: 0.6, step: 0.01, changedBy: 'agent' },
  { key: 'preferredAdvance', label: 'Preferirani avans', initial: 0.3, min: 0, max: 1, step: 0.05, changedBy: 'agent' },
  { key: 'concessionRate', label: 'Popustljivost u pregovorima', initial: 0.3, min: 0, max: 1, step: 0.05, changedBy: 'agent' },
  { key: 'buyerStrictness', label: 'Strogoća prema kupcima', initial: 0, min: -2, max: 2, step: 0.25, changedBy: 'agent' },
  { key: 'loyaltyDiscount', label: 'Popust za postojeće korisnike', initial: 0.01, min: 0, max: 0.1, step: 0.005, changedBy: 'agent' },
  { key: 'strategicWeight', label: 'Težina strateške vrijednosti', initial: 1, min: 0, max: 5, step: 0.25, changedBy: 'agent' },
  { key: 'targetUtilization', label: 'Ciljna iskorištenost', initial: 0.85, min: 0.5, max: 1, step: 0.05, changedBy: 'agent' },
  { key: 'investmentShare', label: 'Investicioni udio slobodnog novca', initial: 0.4, min: 0, max: 1, step: 0.05, changedBy: 'agent' },
  { key: 'paybackTarget', label: 'Ciljni period povrata (poteza)', initial: 10, min: 2, max: 30, step: 1, changedBy: 'agent' },
  { key: 'liquidityReserveTurns', label: 'Rezerva likvidnosti (poteza)', initial: 4, min: 0, max: 16, step: 1, changedBy: 'agent' },
  { key: 'researchShare', label: 'Udio razvojnog fonda za istraživanje', initial: 0.25, min: 0, max: 1, step: 0.05, changedBy: 'agent' },
  { key: 'successorThreshold', label: 'Prag nasljednika (SNI)', initial: 0.55, min: 0.1, max: 0.95, step: 0.05, changedBy: 'agent' },
  { key: 'typicalLifecycle', label: 'Tipični vijek proizvoda (poteza)', initial: 16, min: 4, max: 48, step: 2, changedBy: 'code' },
  { key: 'portfolioWidth', label: 'Širina portfolija', initial: 5, min: 1, max: 16, step: 1, changedBy: 'agent' },
  { key: 'categoryEntryThreshold', label: 'Prag ulaska u kategoriju', initial: 0.3, min: 0.05, max: 0.95, step: 0.05, changedBy: 'agent' },
  { key: 'riskAversion', label: 'Sklonost riziku (lambda)', initial: 1, min: 0, max: 5, step: 0.1, changedBy: 'agent' },
  { key: 'optimismCorrection', label: 'Korekcija optimizma', initial: 1, min: 0.3, max: 1.5, step: 0.05, changedBy: 'code' },
  { key: 'maxCategories', label: 'Najviše aktivnih kategorija', initial: 3, min: 1, max: 6, step: 1, changedBy: 'gm' },
  { key: 'minimumAdvance', label: 'Minimalni avans firme', initial: 0.3, min: 0, max: 1, step: 0.05, changedBy: 'agent' }
]);

const PARAMETERS_BY_KEY = new Map(AGENT_PARAMETERS.map((parameter) => [parameter.key, parameter]));

function findParameterDefinition(key) {
  return PARAMETERS_BY_KEY.get(key) ?? null;
}

function clampParameterValue(key, value) {
  const definition = findParameterDefinition(key);

  if (!definition) {
    throw new Error(`Nepoznat parametar agenta: ${key}.`);
  }

  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : definition.initial;
  return Number(Math.min(definition.max, Math.max(definition.min, safe)).toFixed(4));
}

// Pocetni parametri firme: sablon + nagib misije, uvijek unutar logickih granica.
function buildInitialParameters(tilt = {}) {
  return AGENT_PARAMETERS.map((definition) => {
    const value = clampParameterValue(definition.key, tilt[definition.key] ?? definition.initial);
    return { key: definition.key, value, initial: value, min: definition.min, max: definition.max };
  });
}

function parameterMap(rows) {
  const map = Object.fromEntries(AGENT_PARAMETERS.map((definition) => [definition.key, definition.initial]));
  (rows ?? []).forEach((row) => {
    map[row.key ?? row.param_key] = Number(row.value);
  });
  return map;
}

export { AGENT_PARAMETERS, buildInitialParameters, clampParameterValue, findParameterDefinition, parameterMap };
