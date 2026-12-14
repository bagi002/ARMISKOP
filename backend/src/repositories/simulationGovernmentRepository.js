import { all, run } from '../config/database.js';
import { mapEngineerRow } from '../models/simulationEngineerModel.js';

// Funkcije u vladi (REQ-SW-308) sa podacima inzenjera koji ih vrsi.
const POST_SELECT = `
  SELECT g.state_id AS gov_state_id, g.post AS gov_post, g.appointed_turn AS gov_appointed_turn, e.*
  FROM simulation_government_posts g
  INNER JOIN simulation_engineers e ON e.id = g.engineer_id`;

function mapPostRow(row) {
  return {
    stateId: Number(row.gov_state_id),
    post: row.gov_post,
    appointedTurn: Number(row.gov_appointed_turn),
    engineer: mapEngineerRow(row)
  };
}

async function listSimulationGovernmentPosts(simulationId) {
  const rows = await all(`${POST_SELECT} WHERE g.simulation_id = ? ORDER BY g.state_id, g.post;`, [simulationId]);
  return rows.map(mapPostRow);
}

async function listStateGovernmentPosts(stateId) {
  const rows = await all(`${POST_SELECT} WHERE g.state_id = ? ORDER BY g.post;`, [stateId]);
  return rows.map(mapPostRow);
}

async function insertGovernmentPost({ simulationId, stateId, post, engineerId, appointedTurn }) {
  await run(
    `INSERT INTO simulation_government_posts (simulation_id, state_id, post, engineer_id, appointed_turn)
     VALUES (?, ?, ?, ?, ?);`,
    [simulationId, stateId, post, engineerId, appointedTurn]
  );
}

async function deleteGovernmentPost(stateId, post) {
  await run('DELETE FROM simulation_government_posts WHERE state_id = ? AND post = ?;', [stateId, post]);
}

async function deleteGovernmentPostsByEngineers(engineerIds) {
  for (const engineerId of engineerIds) {
    await run('DELETE FROM simulation_government_posts WHERE engineer_id = ?;', [engineerId]);
  }
}

// Ministar mora da radi u drzavi cijoj vladi pripada (za konfederaciju: u njoj ili nekoj clanici,
// REQ-SW-512); inace funkcija ostaje prazna.
async function deleteMismatchedGovernmentPosts(simulationId) {
  await run(
    `DELETE FROM simulation_government_posts
     WHERE simulation_id = ?
       AND engineer_id IN (
         SELECT g.engineer_id FROM simulation_government_posts g
         INNER JOIN simulation_engineers e ON e.id = g.engineer_id
         WHERE g.simulation_id = ? AND e.work_state_id <> g.state_id
           AND NOT EXISTS (
             SELECT 1 FROM simulation_confederation_members m
             WHERE m.simulation_id = g.simulation_id
               AND m.confederation_state_id = g.state_id AND m.member_state_id = e.work_state_id
           )
       );`,
    [simulationId, simulationId]
  );
}

async function findLastCabinetReshuffleTurn(stateId) {
  const [row] = await all('SELECT last_cabinet_reshuffle_turn FROM simulation_states WHERE id = ?;', [stateId]);
  return row?.last_cabinet_reshuffle_turn ?? null;
}

async function saveCabinetReshuffleTurn(stateId, turnNumber) {
  await run('UPDATE simulation_states SET last_cabinet_reshuffle_turn = ? WHERE id = ?;', [turnNumber, stateId]);
}

export {
  deleteGovernmentPost,
  deleteGovernmentPostsByEngineers,
  deleteMismatchedGovernmentPosts,
  findLastCabinetReshuffleTurn,
  insertGovernmentPost,
  listSimulationGovernmentPosts,
  listStateGovernmentPosts,
  saveCabinetReshuffleTurn
};
