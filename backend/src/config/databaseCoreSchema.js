import { all, run } from './databaseConnection.js';

async function ensureSimulationStateSchema() {
  const stateColumns = await all('PRAGMA table_info(simulation_states);');
  const hasConfederationFlag = stateColumns.some((column) => column.name === 'is_confederation');
  const hasUnEntityFlag = stateColumns.some((column) => column.name === 'is_un_entity');

  if (!hasConfederationFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_confederation INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasUnEntityFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_un_entity INTEGER NOT NULL DEFAULT 0;
    `);
  }
}

async function ensureSimulationTimelineSchema() {
  const simulationColumns = await all('PRAGMA table_info(simulations);');
  const hasCurrentYear = simulationColumns.some((column) => column.name === 'current_year');
  const hasCurrentMonth = simulationColumns.some((column) => column.name === 'current_month');
  const hasTurnNumber = simulationColumns.some((column) => column.name === 'turn_number');

  if (!hasCurrentYear) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN current_year INTEGER;
    `);
  }

  if (!hasCurrentMonth) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN current_month INTEGER;
    `);
  }

  if (!hasTurnNumber) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN turn_number INTEGER NOT NULL DEFAULT 0;
    `);

    await run(`
      UPDATE simulations
      SET turn_number = MAX(
        0,
        CAST(
          (
            ((COALESCE(current_year, start_year) - start_year) * 12)
            + (COALESCE(current_month, 1) - 1)
          ) / 3 AS INTEGER
        )
      );
    `);
  }

  await run(`
    UPDATE simulations
    SET
      current_year = COALESCE(current_year, start_year),
      current_month = CASE
        WHEN current_month IS NULL OR current_month < 1 OR current_month > 12 THEN 1
        ELSE current_month
      END;
  `);
}

export { ensureSimulationStateSchema, ensureSimulationTimelineSchema };
