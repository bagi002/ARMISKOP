import { ensureStateExpenseSchema } from './stateExpenseSchema.js';
import { ensureStateIncomeSchema } from './stateIncomeSchema.js';

// BDP ranijih poteza (REQ-SW-1508). Drzavi je to prihod poteza, a konfederaciji zbir prihoda clanica. Clanstvo po potezu nije
// zapisano, pa se zbir upisuje samo kad je i zbir stanovnika sadasnjih clanica jednak njenom u tom potezu; inace ostaje NULL.
async function backfillTurnGdp(run, all) {
  const [members] = await all("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'simulation_confederation_members';");
  if (!members) return;
  await run('UPDATE simulation_state_turn_stats SET gdp = income WHERE state_id IN (SELECT id FROM simulation_states WHERE is_confederation = 0);');
  await run(`
    UPDATE simulation_state_turn_stats SET gdp = (
      SELECT CASE WHEN SUM(t.population) = simulation_state_turn_stats.population AND COUNT(t.income) = COUNT(*) THEN SUM(t.income) END
      FROM simulation_state_turn_stats t INNER JOIN simulation_confederation_members m ON m.member_state_id = t.state_id
      WHERE m.confederation_state_id = simulation_state_turn_stats.state_id AND t.turn_number = simulation_state_turn_stats.turn_number
    ) WHERE state_id IN (SELECT id FROM simulation_states WHERE is_confederation = 1);
  `);
}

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
    ['infrastructure_avg', 'REAL'], ['soldiers', 'INTEGER'], ['technology_levels', 'INTEGER'],
    ['development_company_count', 'INTEGER'], ['science_center_count', 'INTEGER'], ['engineer_count', 'INTEGER']]) {
    if (!columns.some((column) => column.name === name)) await run(`ALTER TABLE simulation_state_turn_stats ADD COLUMN ${name} ${type};`);
  }
  if (!columns.some((column) => column.name === 'gdp')) {
    await run('ALTER TABLE simulation_state_turn_stats ADD COLUMN gdp REAL;');
    await backfillTurnGdp(run, all);
  }
  await ensureStateExpenseSchema(run, all);
  await ensureStateIncomeSchema(run, all);
}

export { ensureStatisticsSchema };
