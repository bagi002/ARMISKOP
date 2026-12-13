import { BUDGET_KEYS, DEFAULT_BUDGET_SHARES } from '../../../../shared/economy/stateBudgetPolicy.js';
import { migrateLegacyOtherBudget } from './stateBudgetLegacyMigration.js';

function defaultPotValues(budgetExpression) {
  return BUDGET_KEYS.map((key) => `('${key}', ${budgetExpression} * ${DEFAULT_BUDGET_SHARES[key]} / 100.0)`).join(', ');
}

// Kase budzeta drzave i procenti primanja po kasi (REQ-SW-307). Drzava bez reda procenata koristi podrazumevane.
// Zbir kasa prati starting_budget; UN entitet nema kase (njegov budzet je UN trezor).
async function ensureStateBudgetSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_budget_pots (
      state_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (state_id, category),
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_budget_shares (
      state_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      percent INTEGER NOT NULL,
      PRIMARY KEY (state_id, category),
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_pot_turn_incomes (
      state_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      turn_number INTEGER NOT NULL,
      income REAL NOT NULL DEFAULT 0,
      deducted REAL NOT NULL DEFAULT 0,
      owed REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (state_id, category, turn_number),
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await migrateLegacyOtherBudget(run, all);
  for (const key of BUDGET_KEYS) {
    await run(
      `INSERT INTO simulation_state_budget_pots (state_id, category, balance)
       SELECT s.id, ?, COALESCE(s.starting_budget, 0) * ? / 100.0 FROM simulation_states s
       WHERE COALESCE(s.is_un_entity, 0) = 0
         AND NOT EXISTS (SELECT 1 FROM simulation_state_budget_pots p WHERE p.state_id = s.id AND p.category = ?);`,
      [key, DEFAULT_BUDGET_SHARES[key], key]
    );
  }
  // Trigger se pravi iznova da prati trenutni spisak budzeta i podrazumevane procente.
  await run('DROP TRIGGER IF EXISTS create_state_budget_pots_after_insert;');
  await run(`
    CREATE TRIGGER create_state_budget_pots_after_insert
    AFTER INSERT ON simulation_states
    WHEN COALESCE(NEW.is_un_entity, 0) = 0
    BEGIN
      INSERT OR IGNORE INTO simulation_state_budget_pots (state_id, category, balance)
      SELECT NEW.id, v.column1, v.column2 FROM (VALUES ${defaultPotValues('COALESCE(NEW.starting_budget, 0)')}) v;
    END;
  `);
}

export { ensureStateBudgetSchema };
