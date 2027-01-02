import { resolveBudgetLabel } from './economyEngine.js';

// Iz kog namenskog budzeta (REQ-SW-307) se placa koja akcija; raspolozivo je samo stanje te kase.
const SPEND_POT = Object.freeze({
  factory: 'industry',
  development: 'industry',
  university: 'education',
  infrastructure: 'infrastructure',
  weapons: 'military',
  foreign: 'foreign'
});

const CITY_TAB_SPEND = Object.freeze({ overview: 'infrastructure', economy: 'factory', science: 'university', population: 'infrastructure' });

// Drzava bez kasa (UN entitet, stariji odgovor) koristi ukupan budzet.
function resolveSpendBudget(pots, action, total) {
  const key = SPEND_POT[action];
  if (!pots || !key) return { key: null, amount: Number(total) || 0, label: 'Budžet države' };
  return { key, amount: Number(pots[key]) || 0, label: `Budžet: ${resolveBudgetLabel(key)}` };
}

function resolveSpendAmount(pots, action, total) {
  return resolveSpendBudget(pots, action, total).amount;
}

// Kasa iz koje se plaća ulaganje, sa putem do prenosa novca u nju (REQ-SW-1453).
function resolveSpendFund({ pots, action, total, simulationId, payerId }) {
  const budget = resolveSpendBudget(pots, action, total);
  return { ...budget, href: budget.key ? `/simulations/${simulationId}/states/${payerId}?tab=economy&view=budgets&pot=${budget.key}` : null };
}

function resolveCityTabBudget(record, tab) {
  return resolveSpendBudget(record.stateBudgetPots, CITY_TAB_SPEND[tab] ?? 'infrastructure', record.stateBudget);
}

function shortageText(action) {
  const key = SPEND_POT[action];
  return key ? `Nedovoljno u budžetu ${resolveBudgetLabel(key)}` : 'Nedovoljno budžeta';
}

export { SPEND_POT, resolveCityTabBudget, resolveSpendAmount, resolveSpendBudget, resolveSpendFund, shortageText };
