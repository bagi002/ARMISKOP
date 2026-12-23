import { all, run } from '../../config/database.js';
import { relationPair } from '../../../../shared/diplomacy/index.js';

// Vrijednost odnosa na kraju svakog poteza (REQ-SW-1391). Odnos 0 nema red u simulation_relations, pa se biljezi i
// potez sam (par 0:0): bez toga se "nije zabiljezeno" ne bi razlikovalo od nule.
const HISTORY_TURNS = 24;

async function recordRelationSnapshot(simulationId, turnNumber) {
  await run('DELETE FROM simulation_relation_turn_stats WHERE simulation_id = ? AND turn_number = ?;', [simulationId, turnNumber]);
  await run(
    `INSERT INTO simulation_relation_turn_stats (simulation_id, turn_number, state_a_id, state_b_id, value)
     SELECT simulation_id, ?, state_a_id, state_b_id, value FROM simulation_relations WHERE simulation_id = ?
     UNION ALL SELECT ?, ?, 0, 0, 0;`,
    [turnNumber, simulationId, simulationId, turnNumber]
  );
}

// Zavrseni potezi para, od najstarijeg: [{ turnNumber, value }]; potezi prije uvodjenja zapisa se ne izmisljaju.
async function listRelationHistory(simulationId, left, right, beforeTurn) {
  const [a, b] = relationPair(left, right);
  const rows = await all(
    `SELECT t.turn_number, COALESCE(p.value, 0) AS value
     FROM simulation_relation_turn_stats t
     LEFT JOIN simulation_relation_turn_stats p
       ON p.simulation_id = t.simulation_id AND p.turn_number = t.turn_number AND p.state_a_id = ? AND p.state_b_id = ?
     WHERE t.simulation_id = ? AND t.state_a_id = 0 AND t.state_b_id = 0 AND t.turn_number < ?
     ORDER BY t.turn_number DESC LIMIT ?;`,
    [a, b, simulationId, beforeTurn, HISTORY_TURNS]
  );
  return rows.reverse().map((row) => ({ turnNumber: Number(row.turn_number), value: Number(row.value) }));
}

export { HISTORY_TURNS, listRelationHistory, recordRelationSnapshot };
