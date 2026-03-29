function calculateStatePoints(budgetEur, territoryKm2) {
  return 0;
}

function normalizeStateRow(row) {
  const budgetEur = Number(row.starting_budget);
  const territoryKm2 = Number(row.territories);
  const points = calculateStatePoints(budgetEur, territoryKm2);

  return {
    id: row.id,
    name: row.name,
    startingBudgetEur: budgetEur,
    territoryKm2,
    points,
    startingBudget: budgetEur,
    territories: territoryKm2
  };
}

function normalizeSimulationRow(row, states = []) {
  const stateCount = row.state_count !== undefined ? Number(row.state_count) : states.length;
  const armyCount = Number(row.army_count ?? 0);
  const normalizedArmyCount = Number.isInteger(armyCount) && armyCount >= 0 ? armyCount : 0;
  const currentYear = Number(row.current_year ?? row.start_year);
  const normalizedCurrentYear = Number.isInteger(currentYear) ? currentYear : Number(row.start_year);
  const currentMonth = Number(row.current_month ?? 1);
  const normalizedCurrentMonth = Number.isInteger(currentMonth) && currentMonth >= 1 && currentMonth <= 12 ? currentMonth : 1;

  return {
    id: row.id,
    name: row.name,
    startYear: Number(row.start_year),
    currentYear: normalizedCurrentYear,
    currentMonth: normalizedCurrentMonth,
    armyCount: normalizedArmyCount,
    createdAt: row.created_at,
    stateCount,
    states
  };
}

export { calculateStatePoints, normalizeSimulationRow, normalizeStateRow };
