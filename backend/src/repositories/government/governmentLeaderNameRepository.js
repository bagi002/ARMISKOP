import { GOVERNMENT_LEADER_FIRST_NAME } from '../../../../shared/education/index.js';
import { PREMIER_POST } from '../../../../shared/government/index.js';

// Ime predsjednice vlade (REQ-SW-457): premijer drzave, a bez premijera najduze imenovani ministar,
// dobija ime Niki (prezime ostaje). runSql = run iz config/database.js ili run seme baze.
async function applyGovernmentLeaderName(runSql, { simulationId = null } = {}) {
  await runSql(
    `UPDATE simulation_engineers SET first_name = ?
     WHERE first_name <> ? AND id IN (
       SELECT (
         SELECT leader.engineer_id FROM simulation_government_posts leader
         WHERE leader.state_id = g.state_id
         ORDER BY (leader.post = ?) DESC, leader.appointed_turn, leader.post
         LIMIT 1
       )
       FROM simulation_government_posts g
       WHERE ? IS NULL OR g.simulation_id = ?
       GROUP BY g.state_id
     );`,
    [GOVERNMENT_LEADER_FIRST_NAME, GOVERNMENT_LEADER_FIRST_NAME, PREMIER_POST, simulationId, simulationId]
  );
}

export { applyGovernmentLeaderName };
