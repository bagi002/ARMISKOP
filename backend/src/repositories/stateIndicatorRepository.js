import { all } from '../config/database.js';

// Posljednji završeni potezi jedne države (REQ-SW-1445), od najstarijeg. Prosjek odnosa je null dok tog poteza odnosi
// nisu zabilježeni; odnos 0 nema svoj red, pa se zbir dijeli brojem susjeda.
async function listIndicatorHistory(simulationId, stateId, neighborIds, beforeTurn, limit) {
  const slots = neighborIds.map(() => '?').join(', ');
  const relation = neighborIds.length
    ? `CASE WHEN EXISTS (SELECT 1 FROM simulation_relation_turn_stats r WHERE r.simulation_id = t.simulation_id AND r.turn_number = t.turn_number
              AND r.state_a_id = 0 AND r.state_b_id = 0)
         THEN (SELECT COALESCE(SUM(r.value), 0) FROM simulation_relation_turn_stats r
               WHERE r.simulation_id = t.simulation_id AND r.turn_number = t.turn_number
                 AND ((r.state_a_id = ? AND r.state_b_id IN (${slots})) OR (r.state_b_id = ? AND r.state_a_id IN (${slots})))) * 1.0 / ? END`
    : 'NULL';
  const relationParams = neighborIds.length ? [stateId, ...neighborIds, stateId, ...neighborIds, neighborIds.length] : [];
  const rows = await all(
    `SELECT t.turn_number, t.budget, t.population, t.army_points, t.territory, ${relation} AS relation
     FROM simulation_state_turn_stats t WHERE t.simulation_id = ? AND t.state_id = ? AND t.turn_number < ?
     ORDER BY t.turn_number DESC LIMIT ?;`,
    [...relationParams, simulationId, stateId, beforeTurn, limit]
  );
  return rows.reverse().map((row) => ({
    turnNumber: Number(row.turn_number), budget: Number(row.budget), population: Number(row.population), armyPoints: Number(row.army_points),
    territory: Number(row.territory), relation: row.relation === null ? null : Number(row.relation)
  }));
}

export { listIndicatorHistory };
