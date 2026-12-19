import { resolveSpendAmount } from './stateBudgetSpendUi.js';

function toFiniteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// simulation.states ne sadrzi UN entitet, pa se budzet UN vojske cita iz UN trezora;
// drzava placa naoruzanje iz budzeta vojske, a bez detalja vojske iz kase Vojska (REQ-SW-307, REQ-SW-383).
function resolveArmyBudgetOwner(simulation, army) {
  const armyStateId = Number(army?.stateId);

  if (!Number.isInteger(armyStateId) || armyStateId <= 0) {
    return { name: army?.stateName ?? 'Država vojske', budget: 0, isUn: false, state: null };
  }

  const unOrganization = simulation?.unOrganization ?? null;

  if (unOrganization && Number(unOrganization.armyStateId) === armyStateId) {
    return {
      name: 'UN trezor',
      budget: toFiniteNumber(unOrganization.treasuryBudget),
      isUn: true,
      state: null
    };
  }

  const state = simulation?.states?.find((entry) => Number(entry.id) === armyStateId) ?? null;

  // Budzet vojske (REQ-SW-388): kupovina i modernizacija smiju potrositi samo ono sto ostane posle obaveza.
  if (army?.budget) {
    return {
      name: army.name ?? state?.name ?? 'Vojska',
      budget: toFiniteNumber(army.budget.spendable),
      budgetLabel: 'Budžet vojske (poslije obaveza)',
      isUn: false,
      state
    };
  }

  return {
    name: state?.name ?? army?.stateName ?? 'Država vojske',
    budget: toFiniteNumber(resolveSpendAmount(state?.budgetPots, 'weapons', state?.startingBudgetEur ?? state?.startingBudget ?? 0)),
    budgetLabel: state?.budgetPots ? 'Budžet Vojska' : 'Budžet države',
    isUn: false,
    state
  };
}

export { resolveArmyBudgetOwner };
