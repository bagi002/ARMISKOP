import { ensureIndependenceSchema } from './independenceSchema.js';
import { ensureConfederationCollapseSchema } from './confederationCollapseSchema.js';
import { ensureConfederationVetoSchema } from './confederationVetoSchema.js';
import { ensureConfederationDissolutionSchema } from './confederationDissolutionSchema.js';

async function ensureConfederationMembershipSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_confederation_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      confederation_state_id INTEGER NOT NULL,
      member_state_id INTEGER NOT NULL,
      contribution_percent REAL NOT NULL CHECK (contribution_percent >= 0 AND contribution_percent <= 100),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (confederation_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (confederation_state_id, member_state_id),
      UNIQUE (member_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_confederation_members_simulation
    ON simulation_confederation_members(simulation_id, confederation_state_id);
  `);

  await ensureIndependenceSchema(run, all);
  await ensureConfederationCollapseSchema(run);
  await ensureConfederationVetoSchema(run);
  await ensureConfederationDissolutionSchema(run);
}

export { ensureConfederationMembershipSchema };
