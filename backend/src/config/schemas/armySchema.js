import { ensureSimulationArmyWeaponStackSchema } from './armyWeaponStackSchema.js';
import { repairDuplicateArmyWeaponStacks } from './armyWeaponStackRepair.js';
import { ensureArmyGroupFormationColumns } from './armyGroupFormationSchema.js';
import { repairFormationOrdinals } from './formationOrdinalRepair.js';
import { ensureWeaponModernizationPresetSchema } from './weaponModernizationPresetSchema.js';

async function ensureSimulationArmySchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_armies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      points REAL NOT NULL DEFAULT 0,
      armored_vehicle_count INTEGER NOT NULL DEFAULT 0 CHECK (armored_vehicle_count >= 0),
      artillery_count INTEGER NOT NULL DEFAULT 0 CHECK (artillery_count >= 0),
      tank_count INTEGER NOT NULL DEFAULT 0 CHECK (tank_count >= 0),
      pvo_count INTEGER NOT NULL DEFAULT 0 CHECK (pvo_count >= 0),
      helicopter_count INTEGER NOT NULL DEFAULT 0 CHECK (helicopter_count >= 0),
      airplane_count INTEGER NOT NULL DEFAULT 0 CHECK (airplane_count >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  const armyColumns = await all('PRAGMA table_info(simulation_armies);');
  const hasPoints = armyColumns.some((column) => column.name === 'points');
  const hasArmoredVehicleCount = armyColumns.some((column) => column.name === 'armored_vehicle_count');
  const hasArtilleryCount = armyColumns.some((column) => column.name === 'artillery_count');
  const hasTankCount = armyColumns.some((column) => column.name === 'tank_count');
  const hasPvoCount = armyColumns.some((column) => column.name === 'pvo_count');
  const hasHelicopterCount = armyColumns.some((column) => column.name === 'helicopter_count');
  const hasAirplaneCount = armyColumns.some((column) => column.name === 'airplane_count');

  if (!hasPoints) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN points REAL NOT NULL DEFAULT 0;
    `);
  }

  if (!hasArmoredVehicleCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN armored_vehicle_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasArtilleryCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN artillery_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasTankCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN tank_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasPvoCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN pvo_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasHelicopterCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN helicopter_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasAirplaneCount) {
    await run(`
      ALTER TABLE simulation_armies
      ADD COLUMN airplane_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_armies_simulation
    ON simulation_armies(simulation_id, id);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_armies_state
    ON simulation_armies(simulation_id, state_id);
  `);
}

async function ensureSimulationArmyGroupSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      army_id INTEGER NOT NULL,
      parent_group_id INTEGER,
      group_type TEXT NOT NULL DEFAULT 'holding' CHECK (group_type IN ('holding', 'unit')),
      name TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      points REAL NOT NULL DEFAULT 0,
      armored_vehicle_count INTEGER NOT NULL DEFAULT 0 CHECK (armored_vehicle_count >= 0),
      artillery_count INTEGER NOT NULL DEFAULT 0 CHECK (artillery_count >= 0),
      tank_count INTEGER NOT NULL DEFAULT 0 CHECK (tank_count >= 0),
      pvo_count INTEGER NOT NULL DEFAULT 0 CHECK (pvo_count >= 0),
      helicopter_count INTEGER NOT NULL DEFAULT 0 CHECK (helicopter_count >= 0),
      airplane_count INTEGER NOT NULL DEFAULT 0 CHECK (airplane_count >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_group_id) REFERENCES simulation_army_groups(id) ON DELETE CASCADE
    );
  `);

  const groupColumns = await all('PRAGMA table_info(simulation_army_groups);');
  const hasIsDefault = groupColumns.some((column) => column.name === 'is_default');
  const hasPoints = groupColumns.some((column) => column.name === 'points');
  const hasArmoredVehicleCount = groupColumns.some((column) => column.name === 'armored_vehicle_count');
  const hasArtilleryCount = groupColumns.some((column) => column.name === 'artillery_count');
  const hasTankCount = groupColumns.some((column) => column.name === 'tank_count');
  const hasPvoCount = groupColumns.some((column) => column.name === 'pvo_count');
  const hasHelicopterCount = groupColumns.some((column) => column.name === 'helicopter_count');
  const hasAirplaneCount = groupColumns.some((column) => column.name === 'airplane_count');

  if (!hasIsDefault) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0;
    `);
  }
  await ensureArmyGroupFormationColumns(run, groupColumns);

  if (!hasPoints) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN points REAL NOT NULL DEFAULT 0;
    `);
  }

  if (!hasArmoredVehicleCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN armored_vehicle_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasArtilleryCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN artillery_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasTankCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN tank_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasPvoCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN pvo_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasHelicopterCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN helicopter_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasAirplaneCount) {
    await run(`
      ALTER TABLE simulation_army_groups
      ADD COLUMN airplane_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_army_groups_army
    ON simulation_army_groups(simulation_id, army_id, parent_group_id, id);
  `);
}

async function ensureArmySchema(run, all) {
  await ensureSimulationArmySchema(run, all);
  await ensureSimulationArmyGroupSchema(run, all);
  await ensureSimulationArmyWeaponStackSchema(run, all);
  await repairDuplicateArmyWeaponStacks(run, all);
  await ensureWeaponModernizationPresetSchema(run);
  await repairFormationOrdinals(run, all);
}

export { ensureArmySchema };
