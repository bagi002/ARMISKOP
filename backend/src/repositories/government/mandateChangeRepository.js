import { all, run } from '../../config/database.js';
import { CHANGES_KEPT } from '../../../../shared/government/index.js';

// Istorija izmjena mandata (REQ-SW-375): ko, u kom potezu i koja polja.
function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function insertMandateChange({ simulationId, stateId, post, optionKey, turnNumber, actor, playerId, changes }) {
  if (!changes?.length) return;
  await run(
    `INSERT INTO simulation_mandate_changes (simulation_id, state_id, post, option_key, turn_number, actor, player_id, changes_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, post, optionKey ?? null, turnNumber, actor, playerId ?? null, JSON.stringify(changes)]
  );
  await run(
    `DELETE FROM simulation_mandate_changes WHERE state_id = ? AND post = ? AND id NOT IN (
       SELECT id FROM simulation_mandate_changes WHERE state_id = ? AND post = ? ORDER BY id DESC LIMIT ?
     );`,
    [stateId, post, stateId, post, CHANGES_KEPT]
  );
}

async function listMandateChanges(stateId, post, limit = 20) {
  const rows = await all(
    `SELECT c.*, p.name AS player_name FROM simulation_mandate_changes c
     LEFT JOIN simulation_players p ON p.id = c.player_id
     WHERE c.state_id = ? AND c.post = ? ORDER BY c.id DESC LIMIT ?;`,
    [stateId, post, limit]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    optionKey: row.option_key,
    turnNumber: Number(row.turn_number),
    actor: row.actor,
    playerName: row.player_name ?? null,
    changes: parseJson(row.changes_json, []),
    createdAt: row.created_at
  }));
}

export { insertMandateChange, listMandateChanges };
