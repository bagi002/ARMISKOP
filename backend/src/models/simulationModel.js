function normalizeStateRow(row) {
  const budgetEur = Number(row.starting_budget);
  const territoryKm2 = Number(row.territories);

  return {
    id: row.id,
    name: row.name,
    startingBudgetEur: budgetEur,
    territoryKm2,
    startingBudget: budgetEur,
    territories: territoryKm2
  };
}

function normalizeSimulationRow(row, states = []) {
  return {
    id: row.id,
    name: row.name,
    startYear: Number(row.start_year),
    createdAt: row.created_at,
    states
  };
}

export { normalizeSimulationRow, normalizeStateRow };
