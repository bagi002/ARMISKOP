import { all } from '../config/database.js';

// Sirovi podaci sa fronta za ratne izvestaje hronike (REQ-SW-243).
async function listTurnRounds(simulationId, turnNumber) {
  return all(
    `SELECT r.battle_id, r.round_number, r.front_shift, r.front_position_before, r.front_position_after,
       r.attacker_air_points, r.attacker_ground_points, r.defender_air_points, r.defender_ground_points,
       b.name AS battle_name, b.war_id, b.status, b.attacker_side, b.attacker_state_id, b.defender_state_id,
       b.attacker_state_name, b.defender_state_name, b.target_territory, b.backline_territory, w.name AS war_name
     FROM simulation_battle_rounds r
     INNER JOIN simulation_battles b ON b.id = r.battle_id
     INNER JOIN simulation_wars w ON w.id = b.war_id
     WHERE r.simulation_id = ? AND r.resolved_turn_number = ?
     ORDER BY b.war_id, r.battle_id;`,
    [simulationId, turnNumber]
  );
}

async function listTurnCasualties(simulationId, turnNumber) {
  return all(
    `SELECT battle_id, side, war_side, weapon_name, SUM(lost_quantity) AS units, SUM(points_lost) AS points
     FROM simulation_battle_casualties WHERE simulation_id = ? AND resolved_turn_number = ?
     GROUP BY battle_id, side, war_side, weapon_name;`,
    [simulationId, turnNumber]
  );
}

function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

async function listWarRows(warIds) {
  if (!warIds.length) return [];
  return all(
    `SELECT id, name, side_a_name, side_b_name, status, start_turn_number FROM simulation_wars WHERE id IN (${placeholders(warIds)});`,
    warIds
  );
}

async function listWarBattles(warIds) {
  if (!warIds.length) return [];
  return all(
    `SELECT id, war_id, status, attacker_side, front_position, outcome, territory_transfer
     FROM simulation_battles WHERE war_id IN (${placeholders(warIds)});`,
    warIds
  );
}

async function listWarCasualtyTotals(warIds) {
  if (!warIds.length) return [];
  return all(
    `SELECT b.war_id, c.war_side, SUM(c.lost_quantity) AS units, SUM(c.points_lost) AS points
     FROM simulation_battle_casualties c INNER JOIN simulation_battles b ON b.id = c.battle_id
     WHERE b.war_id IN (${placeholders(warIds)}) GROUP BY b.war_id, c.war_side;`,
    warIds
  );
}

export { listTurnCasualties, listTurnRounds, listWarBattles, listWarCasualtyTotals, listWarRows };
