// Kase budzeta drzave kao jedna kolona upita (REQ-SW-307); UN entitet nema kase pa je vrednost null.
function budgetPotsColumn(stateIdExpression) {
  return `(SELECT json_group_object(category, balance) FROM simulation_state_budget_pots p WHERE p.state_id = ${stateIdExpression}) AS budget_pots`;
}

function parseBudgetPots(value) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    const entries = Object.entries(parsed ?? {});
    return entries.length ? Object.fromEntries(entries.map(([key, balance]) => [key, Number(balance) || 0])) : null;
  } catch {
    return null;
  }
}

export { budgetPotsColumn, parseBudgetPots };
