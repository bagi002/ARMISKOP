import { all } from '../../config/database.js';
import { resolveStateExpenseLabel } from '../../../../shared/economy/stateExpensePolicy.js';

// Clanica KF na Stabu (REQ-SW-656): sazetak potrosnje roditeljske KF u zatvorenom potezu.

async function listParentConfederations(simulationId, memberStateIds) {
  if (!memberStateIds.length) return [];
  const placeholders = memberStateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT DISTINCT c.id AS id, c.name AS name, sim.turn_number AS turn_number
       FROM simulation_confederation_members m
       INNER JOIN simulation_states c ON c.id = m.confederation_state_id
       INNER JOIN simulations sim ON sim.id = m.simulation_id
      WHERE m.simulation_id = ? AND m.member_state_id IN (${placeholders})
        AND c.absorbed_into_state_id IS NULL AND c.is_confederation = 1
      ORDER BY c.name COLLATE NOCASE;`,
    [simulationId, ...memberStateIds]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    turnNumber: Number(row.turn_number)
  }));
}

async function summarizeConfederationSpend(confederationId, lastTurn) {
  if (lastTurn < 0) {
    return { turnNumber: lastTurn, total: 0, topCategories: [] };
  }
  const rows = await all(
    `SELECT category, amount FROM simulation_state_turn_expenses
      WHERE state_id = ? AND turn_number = ? ORDER BY amount DESC;`,
    [confederationId, lastTurn]
  );
  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return {
    turnNumber: lastTurn,
    total,
    topCategories: rows.slice(0, 3).map((row) => ({
      key: row.category,
      label: resolveStateExpenseLabel(row.category),
      amount: Number(row.amount) || 0
    }))
  };
}

async function listParentConfederationSpendNotices(simulationId, memberStateIds) {
  const parents = await listParentConfederations(simulationId, memberStateIds);
  const notices = [];
  for (const parent of parents) {
    const spend = await summarizeConfederationSpend(parent.id, parent.turnNumber - 1);
    notices.push({
      id: parent.id,
      name: parent.name,
      turnNumber: spend.turnNumber,
      total: spend.total,
      topCategories: spend.topCategories
    });
  }
  return notices;
}

export { listParentConfederationSpendNotices };
