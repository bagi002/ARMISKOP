import { all } from '../config/database.js';
import { conflictError } from '../services/warErrors.js';

async function findActiveCeasefire(warId, currentTurnNumber) {
  const [row] = await all(
    `
      SELECT id, name, ceasefire_until_turn_number, ceasefire_until_year, ceasefire_until_month
      FROM simulation_war_peace_agreements
      WHERE war_id = ?
        AND agreement_type = 'ceasefire'
        AND signed_turn_number <= ?
        AND ceasefire_until_turn_number > ?
      ORDER BY ceasefire_until_turn_number DESC, id DESC
      LIMIT 1;
    `,
    [warId, currentTurnNumber, currentTurnNumber]
  );

  return row ?? null;
}

async function ensureWarAllowsNewBattle(warId, currentTurnNumber) {
  const ceasefire = await findActiveCeasefire(warId, currentTurnNumber);

  if (ceasefire) {
    throw conflictError(
      `Nova bitka nije dozvoljena dok traje prekid vatre "${ceasefire.name}" (do poteza ${ceasefire.ceasefire_until_turn_number}).`,
      'ceasefire_active'
    );
  }
}

async function listWarsSuspendedForRound(simulationId, nextTurnNumber) {
  const rows = await all(
    `
      SELECT DISTINCT war_id
      FROM simulation_war_peace_agreements
      WHERE simulation_id = ?
        AND agreement_type = 'ceasefire'
        AND signed_turn_number < ?
        AND ceasefire_until_turn_number >= ?;
    `,
    [simulationId, nextTurnNumber, nextTurnNumber]
  );

  return new Set(rows.map((row) => Number(row.war_id)));
}

export { ensureWarAllowsNewBattle, findActiveCeasefire, listWarsSuspendedForRound };
