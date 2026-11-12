import { all } from '../config/database.js';

// Citanja za karticu "Ekonomija" na stranici drzave (REQ-SW-263, REQ-SW-264).
async function listStateImfLoanRows(simulationId, stateId) {
  return all(
    `SELECT l.*, r.resolution_number FROM simulation_un_imf_loans l
     LEFT JOIN simulation_un_resolutions r ON r.id = l.resolution_id
     WHERE l.simulation_id = ? AND l.to_state_id = ? AND l.status != 'withdrawn'
     ORDER BY CASE l.status WHEN 'active' THEN 0 WHEN 'proposed' THEN 1 ELSE 2 END, l.id DESC;`,
    [simulationId, stateId]
  );
}

async function listStateCreditRows(simulationId, stateId) {
  return all(
    `SELECT t.*, f.name AS from_state_name, d.name AS to_state_name FROM simulation_state_budget_transfers t
     INNER JOIN simulation_states f ON f.id = t.from_state_id
     INNER JOIN simulation_states d ON d.id = t.to_state_id
     WHERE t.simulation_id = ? AND t.transfer_mode = 'credit' AND (t.from_state_id = ? OR t.to_state_id = ?)
     ORDER BY CASE t.status WHEN 'active' THEN 0 ELSE 1 END, t.id DESC;`,
    [simulationId, stateId, stateId]
  );
}

async function listStateReparationRows(simulationId, stateId) {
  return all(
    `SELECT * FROM simulation_war_peace_reparations
     WHERE simulation_id = ? AND (debtor_state_id = ? OR creditor_state_id = ?)
     ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id DESC;`,
    [simulationId, stateId, stateId]
  );
}

// Ukupno uplaceno UN po osnovu (taksa, kazne, dobrovoljno) i otplaceno MMF-u od pocetka simulacije.
async function sumStateUnPayments(simulationId, stateId) {
  const rows = await all(
    `SELECT transfer_type, SUM(amount) AS total FROM simulation_un_budget_transfers
     WHERE simulation_id = ? AND from_state_id = ? GROUP BY transfer_type;`,
    [simulationId, stateId]
  );
  const [imfRow] = await all(
    `SELECT COALESCE(SUM(i.amount), 0) AS total FROM simulation_un_imf_loan_installments i
     INNER JOIN simulation_un_imf_loans l ON l.id = i.loan_id
     WHERE i.simulation_id = ? AND l.to_state_id = ?;`,
    [simulationId, stateId]
  );
  const byType = new Map(rows.map((row) => [row.transfer_type, Number(row.total ?? 0)]));
  return {
    tax: byType.get('tax') ?? 0,
    fine: byType.get('fine') ?? 0,
    manual: byType.get('manual') ?? 0,
    imfRepaid: Number(imfRow?.total ?? 0)
  };
}

// Rate nabavke koje ce dospeti do zadatog poteza (ukljucujuci zaostale), samo za otvorene ugovore.
async function sumDueProcurementInstallments(stateId, maxTurn) {
  const [row] = await all(
    `SELECT COALESCE(SUM(i.amount), 0) AS total, COUNT(DISTINCT c.id) AS contracts
     FROM simulation_procurement_installments i
     INNER JOIN simulation_procurement_contracts c ON c.id = i.contract_id
     WHERE c.state_id = ? AND i.status = 'due' AND i.due_turn <= ?
       AND c.status NOT IN ('completed', 'cancelled');`,
    [stateId, maxTurn]
  );
  return { amount: Number(row?.total ?? 0), contractCount: Number(row?.contracts ?? 0) };
}

async function listStateTurnIncomeRows(stateId, fromTurn, toTurn) {
  return all(
    `SELECT turn_number, year, month, income FROM simulation_state_turn_stats
     WHERE state_id = ? AND turn_number BETWEEN ? AND ?;`,
    [stateId, fromTurn, toTurn]
  );
}

export {
  listStateCreditRows,
  listStateImfLoanRows,
  listStateReparationRows,
  listStateTurnIncomeRows,
  sumDueProcurementInstallments,
  sumStateUnPayments
};
