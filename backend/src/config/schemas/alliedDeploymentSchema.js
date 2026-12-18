// Jedinice poslate savezniku (REQ-SW-936). Aditivno: nova tabela i oznaka vojske koja drzi poslate jedinice.
async function ensureAlliedDeploymentSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_armies);');
  if (!columns.some((column) => column.name === 'is_allied_deployment')) {
    await run('ALTER TABLE simulation_armies ADD COLUMN is_allied_deployment INTEGER NOT NULL DEFAULT 0;');
  }
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_allied_deployments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      sender_state_id INTEGER NOT NULL,
      recipient_state_id INTEGER NOT NULL,
      source_army_id INTEGER,
      source_parent_group_id INTEGER,
      group_id INTEGER,
      unit_name TEXT NOT NULL,
      start_turn INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned', 'lost')),
      ended_turn INTEGER,
      end_reason TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (source_army_id) REFERENCES simulation_armies(id) ON DELETE SET NULL,
      FOREIGN KEY (group_id) REFERENCES simulation_army_groups(id) ON DELETE SET NULL
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_allied_deployments_active ON simulation_allied_deployments(simulation_id, status);');
  await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_allied_deployments_active_group
    ON simulation_allied_deployments(group_id) WHERE status = 'active';`);
}

export { ensureAlliedDeploymentSchema };
