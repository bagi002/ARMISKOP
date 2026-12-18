import { all, run } from '../../config/database.js';
import { mergeObligations, mergeTreaties } from '../unification/stateMergeAgreementsRepository.js';

const OBLIGATIONS = {
  credit: { table: 'simulation_state_budget_transfers', columns: ['from_state_id', 'to_state_id'],
    condition: "status = 'active' AND transfer_mode = 'credit'", amount: 'remaining_amount', close: "status = 'completed', remaining_amount = 0" },
  reparations: { table: 'simulation_war_peace_reparations', columns: ['debtor_state_id', 'creditor_state_id'],
    condition: "status = 'active'", amount: 'remaining_amount', close: "status = 'completed', remaining_amount = 0" },
  imf: { table: 'simulation_un_imf_loans', columns: ['to_state_id'],
    condition: "status IN ('proposed', 'active')", amount: 'remaining_amount' },
  peace: { table: 'simulation_peace_obligations', columns: ['first_state_id', 'second_state_id'],
    condition: 'until_turn_number >= (SELECT turn_number FROM simulations WHERE id = simulation_id)', detail: 'obligation_type' },
  treaty: { table: 'simulation_treaties', columns: ['state_a_id', 'state_b_id'],
    condition: "status = 'active'", detail: 'kind' },
  procurement: { table: 'simulation_procurement_contracts', columns: ['state_id'],
    condition: "status NOT IN ('completed', 'cancelled')", amount: 'total_value' }
};

async function listDissolutionObligations(simulationId, confederationId) {
  const result = [];
  for (const [kind, { table, columns, condition, amount, detail }] of Object.entries(OBLIGATIONS)) {
    const rows = await all(
      `SELECT id, ${columns.join(', ')}, ${amount ?? 'NULL'} AS amount, ${detail ?? 'NULL'} AS detail
       FROM ${table} WHERE simulation_id = ? AND ${condition}
       AND (${columns.map((column) => `${column} = ?`).join(' OR ')}) ORDER BY id;`,
      [simulationId, ...columns.map(() => confederationId)]
    );
    result.push(...rows.map((row) => ({
      kind, id: row.id, amount: row.amount, detail: row.detail,
      partyIds: columns.map((column) => row[column]).filter((id) => id !== null && id !== confederationId)
    })));
  }
  return result;
}

async function transferDissolutionObligation(simulationId, confederationId, assignment, turn, armyId) {
  const { kind, id, memberId } = assignment;
  if (kind === 'peace') return mergeObligations(simulationId, memberId, confederationId, turn, id);
  if (kind === 'treaty') return mergeTreaties(simulationId, memberId, confederationId, turn, id);
  if (kind === 'procurement') {
    return run(
      `UPDATE simulation_procurement_contracts SET state_id = ?, army_id = ?, group_id = NULL,
         holding_distribution = NULL, version = version + 1 WHERE simulation_id = ? AND id = ?;`,
      [memberId, armyId, simulationId, id]
    );
  }
  const { table, columns, close } = OBLIGATIONS[kind];
  if (close) {
    const [row] = await all(
      `SELECT id FROM ${table} WHERE simulation_id = ? AND id = ? AND (${columns.join(' = ? OR ')} = ?);`,
      [simulationId, id, ...columns.map(() => memberId)]
    );
    if (row) return run(`UPDATE ${table} SET ${close} WHERE id = ?;`, [id]);
  }
  for (const column of columns) {
    await run(`UPDATE ${table} SET ${column} = ? WHERE simulation_id = ? AND id = ? AND ${column} = ?;`,
      [memberId, simulationId, id, confederationId]);
  }
}

export { listDissolutionObligations, transferDissolutionObligation };
