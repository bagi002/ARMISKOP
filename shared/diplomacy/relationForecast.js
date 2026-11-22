import { clampRelation, decayRelation } from './relationPolicy.js';

// Zasto se odnos mijenja (REQ-SW-654): stalni efekti sljedeceg poteza, istim redom kao diplomatski korak.
function resolveRelationForecast(value, { treaties = 0, occupation = 0, embassies = 0 } = {}) {
  const decayed = decayRelation(value);
  const next = clampRelation(clampRelation(clampRelation(decayed + treaties) + occupation) + embassies);
  return { decay: decayed - Number(value || 0), treaties, occupation, embassies, change: next - Number(value || 0), next };
}

export { resolveRelationForecast };
