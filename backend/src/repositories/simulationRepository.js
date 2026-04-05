import { run } from '../config/database.js';
import { findSimulationById, listSimulations } from './simulationReadRepository.js';

async function createSimulation(payload) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationInsert = await run(
      `
        INSERT INTO simulations (name, start_year, current_year, current_month)
        VALUES (?, ?, ?, 1);
      `,
      [payload.name, payload.startYear, payload.startYear]
    );

    const simulationId = simulationInsert.lastID;

    for (const state of payload.states) {
      await run(
        `
          INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
          VALUES (?, ?, ?, ?, 0);
        `,
        [simulationId, state.name, state.startingBudgetEur, state.territoryKm2]
      );
    }

    const unStateInsertResult = await run(
      `
        INSERT INTO simulation_states (
          simulation_id,
          name,
          starting_budget,
          territories,
          is_confederation,
          is_un_entity
        )
        VALUES (?, 'UN', 0, 0, 0, 1);
      `,
      [simulationId]
    );

    await run(
      `
        INSERT INTO simulation_un_organizations (
          simulation_id,
          un_state_id,
          treasury_budget,
          next_resolution_number
        )
        VALUES (?, ?, 0, 1000);
      `,
      [simulationId, Number(unStateInsertResult.lastID)]
    );

    await run('COMMIT;');
    return findSimulationById(simulationId);
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { createSimulation, findSimulationById, listSimulations };
