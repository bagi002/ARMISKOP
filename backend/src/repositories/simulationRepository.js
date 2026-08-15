import { run } from '../config/database.js';
import { insertGeneratedConfederationMemberStates } from './simulationConfederationMemberRepository.js';
import { findSimulationById, listSimulations } from './simulationReadRepository.js';

async function createSimulation(payload) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationInsert = await run(
      `
        INSERT INTO simulations (name, start_year, current_year, current_month, turn_number)
        VALUES (?, ?, ?, 1, 0);
      `,
      [payload.name, payload.startYear, payload.startYear]
    );

    const simulationId = simulationInsert.lastID;

    for (const state of payload.states) {
      const isConfederation = state.type === 'confederation' ? 1 : 0;
      const stateInsert = await run(
        `
          INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
          VALUES (?, ?, ?, ?, ?);
        `,
        [simulationId, state.name, state.startingBudgetEur, state.territoryKm2, isConfederation]
      );

      if (state.type === 'confederation') {
        await insertGeneratedConfederationMemberStates(simulationId, stateInsert.lastID, state.memberStates);
      }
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

async function deleteSimulation(simulationId) {
  const deleteResult = await run(
    `
      DELETE FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (deleteResult.changes === 0) {
    throw new Error('Simulacija nije pronadjena.');
  }
}

export { createSimulation, deleteSimulation, findSimulationById, listSimulations };
