import { all, run } from '../../config/database.js';

function toRound(row) {
  return {
    id: row.id, confederationId: row.confederation_state_id, proposerId: row.proposer_state_id,
    previousRoundId: row.previous_round_id, turn: row.created_turn, status: row.status,
    members: JSON.parse(row.members_json), terms: JSON.parse(row.terms_json),
    votes: JSON.parse(row.votes_json), outcome: JSON.parse(row.outcome_json), note: row.note,
    inventory: JSON.parse(row.inventory_json)
  };
}

async function loadDissolutionMembership(simulationId, stateId) {
  const [row] = await all(
    `SELECT s.id, s.name FROM simulation_confederation_members m
     JOIN simulation_states s ON s.id = m.confederation_state_id
     WHERE m.simulation_id = ? AND m.member_state_id = ? AND s.absorbed_into_state_id IS NULL;`,
    [simulationId, stateId]
  );
  return row ?? null;
}

function listDissolutionMembers(simulationId, confederationId) {
  return all(
    `SELECT s.id AS stateId, s.name, m.power_bias AS powerBias, m.independence_desire AS independenceDesire,
            m.contribution_percent AS contributionPercent
       FROM simulation_confederation_members m JOIN simulation_states s ON s.id = m.member_state_id
      WHERE m.simulation_id = ? AND m.confederation_state_id = ? AND s.absorbed_into_state_id IS NULL ORDER BY s.id;`,
    [simulationId, confederationId]
  );
}

async function listDissolutionRounds(simulationId, confederationId, stateId) {
  const rows = confederationId
    ? await all(`SELECT * FROM simulation_confederation_dissolution_rounds
                   WHERE simulation_id = ? AND confederation_state_id = ? ORDER BY id DESC LIMIT 15;`, [simulationId, confederationId])
    : await all(`SELECT * FROM simulation_confederation_dissolution_rounds r WHERE r.simulation_id = ?
                   AND r.confederation_state_id = (
                     SELECT d.confederation_state_id FROM simulation_confederation_dissolution_rounds d
                      WHERE d.simulation_id = r.simulation_id AND d.status = 'applied'
                        AND EXISTS (SELECT 1 FROM json_each(d.members_json) WHERE json_extract(value, '$.stateId') = ?)
                      ORDER BY d.id DESC LIMIT 1
                   )
                   AND EXISTS (SELECT 1 FROM json_each(r.members_json) WHERE json_extract(value, '$.stateId') = ?)
                  ORDER BY r.id DESC LIMIT 15;`, [simulationId, stateId, stateId]);
  return rows.map(toRound);
}

async function insertDissolutionRound(simulationId, confederationId, round) {
  const result = await run(
    `INSERT INTO simulation_confederation_dissolution_rounds
       (simulation_id, confederation_state_id, proposer_state_id, previous_round_id, created_turn, status,
        terms_json, note, members_json, votes_json, inventory_json)
     VALUES (?, ?, ?, ?, ?, 'voting', ?, ?, ?, ?, ?);`,
    [simulationId, confederationId, round.proposerId, round.previousRoundId, round.turn,
      JSON.stringify(round.terms), round.note, JSON.stringify(round.members), JSON.stringify(round.votes), JSON.stringify(round.inventory)]
  );
  return { ...round, id: result.lastID, confederationId, status: 'voting', outcome: null };
}

function saveDissolutionRound(round) {
  return run(
    'UPDATE simulation_confederation_dissolution_rounds SET status = ?, votes_json = ?, outcome_json = ? WHERE id = ?;',
    [round.status, JSON.stringify(round.votes), JSON.stringify(round.outcome), round.id]
  );
}

export {
  insertDissolutionRound, listDissolutionMembers, listDissolutionRounds, loadDissolutionMembership, saveDissolutionRound
};
