import { all, run } from '../../config/database.js';

// Ciklus raspodjele budzeta vojski (REQ-SW-405): poslednji potez raspodjele i potpisi neprijatelja i vojski.
async function findDefenseCycle(stateId) {
  const [row] = await all('SELECT * FROM simulation_defense_cycles WHERE state_id = ?;', [stateId]);
  return row ? {
    lastCycleTurn: Number(row.last_cycle_turn), enemySignature: row.enemy_signature, armySignature: row.army_signature
  } : null;
}

async function saveDefenseCycle({ simulationId, stateId, turnNumber, enemySignature, armySignature }) {
  await run(
    `INSERT INTO simulation_defense_cycles (state_id, simulation_id, last_cycle_turn, enemy_signature, army_signature)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (state_id) DO UPDATE SET last_cycle_turn = excluded.last_cycle_turn,
       enemy_signature = excluded.enemy_signature, army_signature = excluded.army_signature;`,
    [stateId, simulationId, turnNumber, enemySignature, armySignature]
  );
}

export { findDefenseCycle, saveDefenseCycle };
