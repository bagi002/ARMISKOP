import { all, run } from '../config/database.js';

async function recordDemandSignal(signal) {
  if (signal.stockShortfall <= 0 && signal.deadlineShortfall <= 0) return;
  await run(`INSERT OR IGNORE INTO simulation_company_demand_signals
    (negotiation_id, offer_version, simulation_id, company_id, product_id, state_id, turn,
      requested_quantity, stock_shortfall, deadline_shortfall, desired_turn)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
  [signal.negotiationId, signal.offerVersion, signal.simulationId, signal.companyId, signal.productId,
    signal.stateId, signal.turn, signal.quantity, signal.stockShortfall, signal.deadlineShortfall, signal.desiredTurn ?? null]);
}

async function listDemandSignals(simulationId, fromTurn) {
  // Svaka verzija je u evidenciji; ponovljeni upiti istog kupca u potezu daju samo najjaci signal.
  const rows = await all(`SELECT d.product_id, d.state_id, d.turn,
      MAX(CASE WHEN n.status = 'signed'
        THEN MIN(MAX(d.stock_shortfall, d.deadline_shortfall), MAX(0, d.requested_quantity - COALESCE(c.quantity, 0)))
        ELSE MAX(d.stock_shortfall, d.deadline_shortfall) END) AS shortfall
    FROM simulation_company_demand_signals d
    INNER JOIN simulation_procurement_negotiations n ON n.id = d.negotiation_id
    LEFT JOIN simulation_procurement_contracts c ON c.negotiation_id = n.id
    WHERE d.simulation_id = ? AND d.turn >= ?
    GROUP BY d.product_id, d.state_id, d.turn HAVING shortfall > 0;`, [simulationId, fromTurn]);
  return rows.map((row) => ({ productId: Number(row.product_id), stateId: Number(row.state_id),
    turn: Number(row.turn), shortfall: Number(row.shortfall) }));
}

export { listDemandSignals, recordDemandSignal };
