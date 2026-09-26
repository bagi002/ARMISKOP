function toFiniteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// simulation.states ne sadrzi UN entitet, pa se budzet UN vojske cita iz UN trezora.
function resolveArmyBudgetOwner(simulation, army) {
  const armyStateId = Number(army?.stateId);

  if (!Number.isInteger(armyStateId) || armyStateId <= 0) {
    return { name: army?.stateName ?? 'Drzava vojske', budget: 0, isUn: false, state: null };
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

  return {
    name: state?.name ?? army?.stateName ?? 'Drzava vojske',
    budget: toFiniteNumber(state?.startingBudgetEur ?? state?.startingBudget ?? 0),
    isUn: false,
    state
  };
}

export { resolveArmyBudgetOwner };
