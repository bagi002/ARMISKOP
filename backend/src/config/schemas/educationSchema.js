import { ensureEngineerTraitsSchema } from './engineerTraitsSchema.js';
import { ensureEngineerWorkPerks } from './engineerPerkSchema.js';

// Univerziteti (nivo iz XP-a kao fabrike), zivi inzenjeri (penzionisani se brisu) i zbir po potezu.
async function ensureEducationSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_universities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0),
      profile TEXT NOT NULL DEFAULT 'general',
      built_turn INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_universities_city ON simulation_universities(city_id);');
  const universityColumns = await all('PRAGMA table_info(simulation_universities);');
  if (!universityColumns.some((column) => column.name === 'skill_weights')) {
    // NULL = tezine se izvode iz starog profila (REQ-SW-260).
    await run('ALTER TABLE simulation_universities ADD COLUMN skill_weights TEXT;');
  }
  if (!universityColumns.some((column) => column.name === 'upkeep_payer_state_id')) {
    // Konfederacija koja je platila gradnju (REQ-SW-737); NULL = odrzavanje placa vlasnik grada (i svi stari univerziteti).
    await run('ALTER TABLE simulation_universities ADD COLUMN upkeep_payer_state_id INTEGER REFERENCES simulation_states(id) ON DELETE SET NULL;');
  }
  if (!universityColumns.some((column) => column.name === 'guidance_weights')) {
    // Usmjerenje koje je igrac KF zadao univerzitetu clanice i KF koja ga je zadala (REQ-SW-1505); NULL = racuna se iz potreba fabrika.
    await run('ALTER TABLE simulation_universities ADD COLUMN guidance_weights TEXT;');
    await run('ALTER TABLE simulation_universities ADD COLUMN guidance_state_id INTEGER REFERENCES simulation_states(id) ON DELETE SET NULL;');
  }

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_engineers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      skill TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
      xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0),
      nationality_state_id INTEGER NOT NULL,
      home_state_id INTEGER NOT NULL,
      work_state_id INTEGER NOT NULL,
      university_id INTEGER,
      university_name TEXT NOT NULL DEFAULT '',
      factory_id INTEGER,
      graduated_turn INTEGER NOT NULL,
      joined_factory_turn INTEGER,
      arrived_state_turn INTEGER NOT NULL,
      unemployed_since INTEGER,
      migrations INTEGER NOT NULL DEFAULT 0,
      career TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (nationality_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (work_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (university_id) REFERENCES simulation_universities(id) ON DELETE SET NULL,
      FOREIGN KEY (factory_id) REFERENCES simulation_factories(id) ON DELETE SET NULL
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_engineers_sim ON simulation_engineers(simulation_id, work_state_id);');
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_engineers_factory ON simulation_engineers(factory_id);');

  await ensureEngineerTraitsSchema(run, all);
  await ensureEngineerWorkPerks(run, all);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_education_turns (
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      upkeep REAL NOT NULL DEFAULT 0,
      graduates INTEGER NOT NULL DEFAULT 0,
      retirements INTEGER NOT NULL DEFAULT 0,
      emigrants INTEGER NOT NULL DEFAULT 0,
      immigrants INTEGER NOT NULL DEFAULT 0,
      best_graduate_level INTEGER NOT NULL DEFAULT 0,
      engineers INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (simulation_id, turn_number, state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
}

export { ensureEducationSchema };
