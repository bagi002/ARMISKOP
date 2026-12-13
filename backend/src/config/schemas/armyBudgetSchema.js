import { equalArmyShares } from '../../../../shared/economy/index.js';

// Budzeti vojski unutar kase Vojska (REQ-SW-381..385); brisanje vojske brise budzet i procenat (novac ostaje nerasporedjen).
async function ensureArmyBudgetSchema(run, all) {
  const existing = await all(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'simulation_army_budget_shares';"
  );
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_budget_pots (
      army_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_budget_shares (
      army_id INTEGER PRIMARY KEY,
      state_id INTEGER NOT NULL,
      percent INTEGER NOT NULL DEFAULT 0 CHECK (percent >= 0 AND percent <= 100),
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_turn_expenses (
      army_id INTEGER NOT NULL,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (army_id, turn_number, category),
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  // Priliv koji je vojski stvarno knjizen u potezu i odbici doprinosa iz njega (REQ-SW-739).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_turn_incomes (
      army_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      income REAL NOT NULL DEFAULT 0,
      deducted REAL NOT NULL DEFAULT 0,
      owed REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (army_id, turn_number),
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_army_budget_pots_state ON simulation_army_budget_pots (state_id);');
  await run('CREATE INDEX IF NOT EXISTS idx_army_budget_shares_state ON simulation_army_budget_shares (state_id);');
  if (existing.length === 0) await seedEqualArmyShares(run, all);
}

// Prelaz postojecih simulacija: jednaki procenti vojski po drzavi, postojeci novac ostaje nerasporedjen.
async function seedEqualArmyShares(run, all) {
  const armies = await all(`
    SELECT a.id, a.state_id
    FROM simulation_armies a
    JOIN simulation_states s ON s.id = a.state_id
    WHERE COALESCE(s.is_un_entity, 0) = 0
    ORDER BY a.state_id, a.id;
  `);
  const byState = new Map();
  armies.forEach((army) => {
    const list = byState.get(army.state_id) || [];
    list.push(Number(army.id));
    byState.set(army.state_id, list);
  });
  for (const [stateId, armyIds] of byState) {
    for (const { armyId, percent } of equalArmyShares(armyIds)) {
      await run(
        'INSERT OR IGNORE INTO simulation_army_budget_shares (army_id, state_id, percent) VALUES (?, ?, ?);',
        [armyId, stateId, percent]
      );
    }
  }
}

export { ensureArmyBudgetSchema };
