async function ensureStateUnEntityFlagSchema(run, all) {
  const stateColumns = await all('PRAGMA table_info(simulation_states);');
  const hasUnEntityFlag = stateColumns.some((column) => column.name === 'is_un_entity');

  if (!hasUnEntityFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_un_entity INTEGER NOT NULL DEFAULT 0;
    `);
  }
}

async function ensureUnOrganizationSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_organizations (
      simulation_id INTEGER PRIMARY KEY,
      un_state_id INTEGER NOT NULL,
      treasury_budget REAL NOT NULL DEFAULT 0 CHECK (treasury_budget >= 0),
      next_resolution_number INTEGER NOT NULL DEFAULT 1000 CHECK (next_resolution_number >= 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (un_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_organizations_un_state
    ON simulation_un_organizations(un_state_id);
  `);
}

async function ensureUnMembershipSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      joined_year INTEGER,
      joined_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_memberships_simulation
    ON simulation_un_memberships(simulation_id, state_id);
  `);
}

async function ensureUnMembershipEventSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_membership_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      event_type TEXT NOT NULL CHECK (event_type IN ('joined', 'admission_rejected', 'withdrawal', 'expulsion')),
      event_year INTEGER,
      event_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_membership_events_simulation
    ON simulation_un_membership_events(simulation_id, id DESC);
  `);
}

async function ensureUnMembershipRequestSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_membership_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      requested_year INTEGER,
      requested_month INTEGER,
      resolved_year INTEGER,
      resolved_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_membership_requests_simulation
    ON simulation_un_membership_requests(simulation_id, status, id);
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_membership_request_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      request_id INTEGER NOT NULL,
      voter_state_id INTEGER NOT NULL,
      vote TEXT NOT NULL CHECK (vote IN ('yes', 'no')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (request_id) REFERENCES simulation_un_membership_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (voter_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (request_id, voter_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_membership_request_votes
    ON simulation_un_membership_request_votes(simulation_id, request_id, voter_state_id);
  `);
}

export {
  ensureStateUnEntityFlagSchema,
  ensureUnMembershipEventSchema,
  ensureUnMembershipRequestSchema,
  ensureUnMembershipSchema,
  ensureUnOrganizationSchema
};
