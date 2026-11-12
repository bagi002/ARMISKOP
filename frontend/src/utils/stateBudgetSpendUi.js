import { resolveBudgetLabel } from './economyEngine.js';

// Iz kog namenskog budzeta (REQ-SW-307) se placa koja akcija; raspolozivo je samo stanje te kase.
const SPEND_POT = Object.freeze({
  factory: 'industry',
  university: 'education',
  infrastructure: 'infrastructure',
  weapons: 'military',
  foreign: 'foreign'
});

const CITY_TAB_SPEND = Object.freeze({ overview: 'infrastructure', factories: 'factory', universities: 'university' });

// Drzava bez kasa (UN entitet, stariji odgovor) koristi ukupan budzet.
function resolveSpendBudget(pots, action, total) {
  const key = SPEND_POT[action];
  if (!pots || !key) return { key: null, amount: Number(total) || 0, label: 'Budzet drzave' };
  return { key, amount: Number(pots[key]) || 0, label: `Budzet: ${resolveBudgetLabel(key)}` };
}

function resolveSpendAmount(pots, action, total) {
  return resolveSpendBudget(pots, action, total).amount;
}

function resolveCityTabBudget(record, tab) {
  return resolveSpendBudget(record.stateBudgetPots, CITY_TAB_SPEND[tab] ?? 'infrastructure', record.stateBudget);
}

function shortageText(action) {
  const key = SPEND_POT[action];
  return key ? `Nedovoljno u budzetu ${resolveBudgetLabel(key)}` : 'Nedovoljno budzeta';
}

export { SPEND_POT, resolveCityTabBudget, resolveSpendAmount, resolveSpendBudget, shortageText };
