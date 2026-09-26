import { all, run } from '../config/database.js';

const COMPLETION_EPSILON = 0.000001;

function resolveReparationInstallmentDue(row) {
  const remainingAmount = Number(row.remaining_amount ?? 0);
  const installmentAmount = Number(row.installment_amount ?? 0);

  if (remainingAmount <= 0 || installmentAmount <= 0) return 0;
  return Math.min(remainingAmount, installmentAmount);
}

async function applyPeaceReparationInstallments(simulationId) {
  const rows = await all(
    `
      SELECT * FROM simulation_war_peace_reparations
      WHERE simulation_id = ? AND status = 'active' AND remaining_amount > 0
        AND paid_installments < installment_count
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  for (const row of rows) {
    const dueAmount = resolveReparationInstallmentDue(row);
    if (dueAmount <= 0) continue;

    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ?;', [
      dueAmount,
      simulationId,
      row.debtor_state_id
    ]);
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
      dueAmount,
      simulationId,
      row.creditor_state_id
    ]);

    const paidInstallments = Number(row.paid_installments) + 1;
    const remainingAmount = Math.max(0, Number(row.remaining_amount) - dueAmount);
    const completed = paidInstallments >= Number(row.installment_count) || remainingAmount <= COMPLETION_EPSILON;

    await run(
      `UPDATE simulation_war_peace_reparations
       SET paid_installments = ?, remaining_amount = ?, status = ? WHERE id = ?;`,
      [paidInstallments, completed ? 0 : remainingAmount, completed ? 'completed' : 'active', row.id]
    );
  }
}

export { applyPeaceReparationInstallments, resolveReparationInstallmentDue };
