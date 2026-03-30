import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';

async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }
}

async function createSimulationMarketWeapon(simulationId, payload) {
  await ensureSimulationExists(simulationId);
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
          sold_copies
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        payload.name,
        payload.category,
        payload.attack,
        payload.defense,
        payload.health,
        payload.price,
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
