import { all, run } from '../config/database.js';
import { buildStateNationalitySnapshots } from '../models/simulationNationalityStatisticsModel.js';

// Upisuje sastav po nacionalnosti svake drzave u snimak poteza (REQ-SW-213); prepisuje raniji snimak istog poteza.
async function recordStateNationalitySnapshot(simulationId, turnNumber) {
  const stateRows = await all(
    'SELECT id, is_confederation FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  const compositionRows = await all(
    `SELECT c.state_id, n.nationality_id, SUM(n.population) AS population
     FROM simulation_city_population_nationalities n INNER JOIN simulation_cities c ON c.id = n.city_id
     WHERE n.simulation_id = ? GROUP BY c.state_id, n.nationality_id;`,
    [simulationId]
  );
  const membershipRows = await all(
    'SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );

  await run('DELETE FROM simulation_population_nationality_stats WHERE simulation_id = ? AND turn_number = ?;', [simulationId, turnNumber]);
  const snapshots = buildStateNationalitySnapshots(stateRows, compositionRows, membershipRows);
  for (const [stateId, composition] of snapshots) {
    for (const [nationalityId, population] of composition) {
      await run(
        `INSERT INTO simulation_population_nationality_stats
          (simulation_id, state_id, turn_number, nationality_id, population) VALUES (?, ?, ?, ?, ?);`,
        [simulationId, stateId, turnNumber, nationalityId, population]
      );
    }
  }
}

async function listStateNationalityTurnStats(simulationId, beforeTurn) {
  return all(
    `SELECT t.state_id, t.turn_number, t.nationality_id, t.population,
            n.name AS nationality_name, n.color AS nationality_color
     FROM simulation_population_nationality_stats t
     LEFT JOIN simulation_nationalities n ON n.id = t.nationality_id
     WHERE t.simulation_id = ? AND t.turn_number < ? ORDER BY t.turn_number ASC;`,
    [simulationId, beforeTurn]
  );
}

export { listStateNationalityTurnStats, recordStateNationalitySnapshot };
