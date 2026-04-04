import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';

async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, start_year, current_year
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }

  return simulationRow;
}

async function createSimulationMarketWeapon(simulationId, payload) {
  const simulationRow = await ensureSimulationExists(simulationId);
  const listedYear = Number(simulationRow.current_year ?? simulationRow.start_year);
  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        INSERT INTO simulation_market_weapons (
          simulation_id,
          name,
          category,
          attack,
          defense,
          health,
          price,
          listed_year,
          sold_copies
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        payload.name,
        payload.category,
        payload.attack,
        payload.defense,
        payload.health,
        payload.price,
        listedYear,
        payload.soldCopies
      ]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createSimulationMarketWeapon };
