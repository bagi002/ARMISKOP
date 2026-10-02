// Privatni upiti kupaca nisu prodaja niti prihod (REQ-SW-176).
async function ensureCompanyDemandSchema(run) {
  await run(`CREATE TABLE IF NOT EXISTS simulation_company_demand_signals (
    negotiation_id INTEGER NOT NULL,
    offer_version INTEGER NOT NULL,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    state_id INTEGER NOT NULL,
    turn INTEGER NOT NULL,
    requested_quantity INTEGER NOT NULL,
    stock_shortfall INTEGER NOT NULL,
    deadline_shortfall INTEGER NOT NULL,
    desired_turn INTEGER,
    PRIMARY KEY (negotiation_id, offer_version),
    FOREIGN KEY (negotiation_id) REFERENCES simulation_procurement_negotiations(id) ON DELETE CASCADE
  );`);
  await run('CREATE INDEX IF NOT EXISTS idx_company_demand_sim_turn ON simulation_company_demand_signals(simulation_id, turn);');
}

export { ensureCompanyDemandSchema };
