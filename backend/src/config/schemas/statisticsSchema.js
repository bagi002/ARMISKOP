import { ensureStateExpenseSchema } from './stateExpenseSchema.js';
import { ensureStateIncomeSchema } from './stateIncomeSchema.js';

// Snimci stanja po potezu za karticu "Statistika"; category_stats je JSON { kategorija: { quantity, points } }.
async function ensureStatisticsSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_turn_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      territory REAL NOT NULL DEFAULT 0,
      population INTEGER NOT NULL DEFAULT 0,
      budget REAL NOT NULL DEFAULT 0,
      army_points REAL NOT NULL DEFAULT 0,
      category_stats TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, state_id, turn_number)
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_turn_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      army_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      points REAL NOT NULL DEFAULT 0,
      category_stats TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, army_id, turn_number)
    );
  `);
  // Stanovnistvo drzave po nacionalnosti u snimku poteza (REQ-SW-213).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_nationality_turn_stats (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      nationality_state_id INTEGER NOT NULL,
      population INTEGER NOT NULL CHECK (population > 0),
      PRIMARY KEY (state_id, turn_number, nationality_state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_state_nationality_turn_stats_simulation
    ON simulation_state_nationality_turn_stats(simulation_id, turn_number);`);
  // Bruto prihod poteza (REQ-SW-120, REQ-SW-124); NULL za poteze pre uvodjenja kolone.
  const columns = await all('PRAGMA table_info(simulation_state_turn_stats);');
  if (!columns.some((column) => column.name === 'income')) {
    await run('ALTER TABLE simulation_state_turn_stats ADD COLUMN income REAL;');
  }
  // Indeks znanja drzave na kraju poteza (REQ-SW-261); NULL za poteze pre uvodjenja kolone.
  if (!columns.some((column) => column.name === 'knowledge_index')) {
    await run('ALTER TABLE simulation_state_turn_stats ADD COLUMN knowledge_index REAL;');
  }
  // Dodatni pokazatelji (REQ-SW-510); NULL za poteze pre uvodjenja kolona.
  for (const [name, type] of [['unemployment_percent', 'REAL'], ['factory_count', 'INTEGER'], ['university_count', 'INTEGER'],
    ['infrastructure_avg', 'REAL'], ['soldiers', 'INTEGER']]) {
    if (!columns.some((column) => column.name === name)) await run(`ALTER TABLE simulation_state_turn_stats ADD COLUMN ${name} ${type};`);
  }
  await ensureStateExpenseSchema(run, all);
  await ensureStateIncomeSchema(run, all);
}

export { ensureStatisticsSchema };
