import { all } from '../config/database.js';

// Krediti i transferi izmedju drzava i knjige prihoda/rashoda zatvorenog poteza za hroniku (REQ-SW-278).
const LEDGER_EXPENSES = ['factory_investment', 'development_company_investment', 'infrastructure_investment', 'university_investment',
  'science_center_investment', 'weapon_modernization', 'weapon_purchase'];
const LEDGER_INCOMES = ['weapon_sale'];

function transferRef(row) {
  return {
    id: Number(row.id),
    from: { id: Number(row.from_state_id), name: row.from_name ?? '' },
    to: { id: Number(row.to_state_id), name: row.to_name ?? '' },
    mode: row.transfer_mode,
    amount: Number(row.principal_amount),
    interestPercent: Number(row.interest_percent),
    installments: Number(row.installment_count)
  };
}

const TRANSFER_SELECT = `SELECT t.id, t.from_state_id, t.to_state_id, t.transfer_mode, t.principal_amount, t.interest_percent,
         t.installment_count, f.name AS from_name, d.name AS to_name
  FROM simulation_state_budget_transfers t
  LEFT JOIN simulation_states f ON f.id = t.from_state_id
  LEFT JOIN simulation_states d ON d.id = t.to_state_id`;

async function loadChronicleFinance(simulationId) {
  const [max] = await all('SELECT MAX(id) AS max_id FROM simulation_state_budget_transfers WHERE simulation_id = ?;', [simulationId]);
  return { maxTransferId: Number(max?.max_id ?? 0) };
}

async function listChronicleTransfersAfter(simulationId, transferId) {
  const rows = await all(`${TRANSFER_SELECT} WHERE t.simulation_id = ? AND t.id > ? ORDER BY t.principal_amount DESC, t.id ASC;`, [simulationId, transferId]);
  return rows.map(transferRef);
}

async function listLedgerRows(table, simulationId, turnNumber, categories) {
  const rows = await all(
    `SELECT l.state_id, l.category, l.amount, s.name AS state_name FROM ${table} l
     LEFT JOIN simulation_states s ON s.id = l.state_id
     WHERE l.simulation_id = ? AND l.turn_number = ? AND l.amount > 0
       AND l.category IN (${categories.map(() => '?').join(',')});`,
    [simulationId, turnNumber, ...categories]
  );
  return rows.map((row) => ({
    state: { id: Number(row.state_id), name: row.state_name ?? '' },
    category: row.category,
    amount: Number(row.amount)
  }));
}

// Potez koji se zatvorio: akcije igraca tokom poteza i obracun knjize se pod njegovim brojem.
async function listChronicleLedger(simulationId, closedTurnNumber) {
  if (closedTurnNumber < 0) return [];
  return [
    ...(await listLedgerRows('simulation_state_turn_expenses', simulationId, closedTurnNumber, LEDGER_EXPENSES)),
    ...(await listLedgerRows('simulation_state_turn_incomes', simulationId, closedTurnNumber, LEDGER_INCOMES))
  ];
}

export { listChronicleLedger, listChronicleTransfersAfter, loadChronicleFinance };
