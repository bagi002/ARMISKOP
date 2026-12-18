import { clampRelation, decayRelation } from './relationPolicy.js';

// Zasto se odnos mijenja (REQ-SW-654): stalni efekti sljedeceg poteza, istim redom kao diplomatski korak.
function resolveRelationForecast(value, { treaties = 0, occupation = 0, disputes = 0, embassies = 0 } = {}) {
  const decayed = decayRelation(value);
  const next = clampRelation(clampRelation(clampRelation(clampRelation(decayed + treaties) + occupation) + disputes) + embassies);
  return { decay: decayed - Number(value || 0), treaties, occupation, disputes, embassies, change: next - Number(value || 0), next };
}

export { resolveRelationForecast };
