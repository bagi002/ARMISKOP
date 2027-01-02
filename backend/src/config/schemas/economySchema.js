import { ensureDevelopmentCompanySchema } from './developmentCompanySchema.js';
import { ensureEducationSchema } from './educationSchema.js';
import { ensureScienceSchema } from './scienceSchema.js';
import { ensureTechnologyOwnershipSchema } from './technologyOwnershipSchema.js';
import { ensureNationalitySchema } from './nationalitySchema.js';

async function ensureStateCitySeedColumn(run, all) {
  const columns = await all('PRAGMA table_info(simulation_states);');
  if (!columns.some((column) => column.name === 'cities_seeded')) {
    await run('ALTER TABLE simulation_states ADD COLUMN cities_seeded INTEGER NOT NULL DEFAULT 0;');
  }
}

const CITY_COLUMNS = `id, simulation_id, state_id, name, map_cell, is_capital, population, infrastructure,
  last_births, last_deaths, last_tax_income, last_factory_income, created_at`;

function citiesTableSql(tableName) {
  return `
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      map_cell INTEGER NOT NULL,
      is_capital INTEGER NOT NULL DEFAULT 0,
      population INTEGER NOT NULL DEFAULT 0 CHECK (population >= 0),
      infrastructure REAL NOT NULL DEFAULT 0 CHECK (infrastructure >= 0),
      last_births INTEGER NOT NULL DEFAULT 0,
      last_deaths INTEGER NOT NULL DEFAULT 0,
      last_tax_income REAL NOT NULL DEFAULT 0,
      last_factory_income REAL NOT NULL DEFAULT 0,
      last_migration INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, map_cell)
    );
  `;
}

// Starije baze imaju CHECK infrastructure <= 100. Nova tabela se puni pa preimenuje
// (bez RENAME stare tabele), da fabrike i dalje referenciraju simulation_cities.
async function removeInfrastructureUpperBound(run, all) {
  const [row] = await all("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'simulation_cities';");
  if (!row || !String(row.sql ?? '').includes('infrastructure <= 100')) return;

  await run('PRAGMA foreign_keys = OFF;');
  await run('DROP TABLE IF EXISTS simulation_cities_next;');
  await run(citiesTableSql('simulation_cities_next'));
  await run(`INSERT INTO simulation_cities_next (${CITY_COLUMNS}) SELECT ${CITY_COLUMNS} FROM simulation_cities;`);
  await run('DROP TABLE simulation_cities;');
  await run('ALTER TABLE simulation_cities_next RENAME TO simulation_cities;');
  await run('PRAGMA foreign_keys = ON;');
}

// Fabrike se vode kroz XP; postojeci nivo L dobija tacno XP praga tog nivoa (50 x L x (L-1)).
// Kolona condition ostaje zbog starih baza, ali se vise ne koristi.
async function ensureFactoryXpColumn(run, all) {
  const columns = await all('PRAGMA table_info(simulation_factories);');
  if (columns.some((column) => column.name === 'xp')) return;
  await run('ALTER TABLE simulation_factories ADD COLUMN xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0);');
  await run('UPDATE simulation_factories SET xp = 50.0 * level * (level - 1);');
}

async function ensureColumn(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

async function ensureEconomySchema(run, all) {
  await ensureStateCitySeedColumn(run, all);

  await run(citiesTableSql('simulation_cities'));
  await removeInfrastructureUpperBound(run, all);
  await ensureColumn(run, all, 'simulation_cities', 'last_migration', 'INTEGER NOT NULL DEFAULT 0');
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_cities_state ON simulation_cities(simulation_id, state_id);');

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_factories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
      condition REAL NOT NULL DEFAULT 100 CHECK (condition >= 0 AND condition <= 100),
      xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0),
      last_workers INTEGER NOT NULL DEFAULT 0,
      built_turn INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await ensureFactoryXpColumn(run, all);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_factories_city ON simulation_factories(city_id);');

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_economy_turns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      population_before INTEGER NOT NULL,
      births INTEGER NOT NULL,
      deaths INTEGER NOT NULL,
      birth_rate REAL NOT NULL,
      tax_income REAL NOT NULL,
      factory_income REAL NOT NULL,
      migrants INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, turn_number)
    );
  `);
  await ensureColumn(run, all, 'simulation_economy_turns', 'migrants', 'INTEGER NOT NULL DEFAULT 0');
  await ensureNationalitySchema(run, all);
  await ensureEducationSchema(run, all);
  await ensureScienceSchema(run);
  await ensureTechnologyOwnershipSchema(run);
  await ensureDevelopmentCompanySchema(run, all);
}

export { ensureEconomySchema };
