import { all, run } from '../../config/database.js';
import { INDEPENDENCE_STATUS } from '../../../../shared/confederation/index.js';

function parseVote(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function mapCrisis(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    confederationStateId: Number(row.confederation_state_id),
    republicStateId: Number(row.republic_state_id),
    declaredTurn: Number(row.declared_turn),
    status: row.status,
    warOutcome: row.war_outcome ?? null,
    warId: row.war_id === null || row.war_id === undefined ? null : Number(row.war_id),
    passageTurns: row.passage_turns === null || row.passage_turns === undefined ? null : Number(row.passage_turns),
    splitPercent: row.split_percent === null || row.split_percent === undefined ? null : Number(row.split_percent),
    targetArmyId: row.target_army_id === null || row.target_army_id === undefined ? null : Number(row.target_army_id),
    responseTurn: row.response_turn === null || row.response_turn === undefined ? null : Number(row.response_turn),
    pendingDecisionId: row.pending_decision_id === null || row.pending_decision_id === undefined
      ? null
      : Number(row.pending_decision_id),
    // Rezultat glasanja clanica (REQ-SW-802).
    voteSummary: parseVote(row.vote_summary)
  };
}

async function insertIndependenceCrisis({
  simulationId, confederationStateId, republicStateId, declaredTurn, pendingDecisionId = null, formerMembership = null
}) {
  const result = await run(
    `INSERT INTO simulation_independence_crises (
      simulation_id, confederation_state_id, republic_state_id, declared_turn, status, pending_decision_id, former_membership
    ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, confederationStateId, republicStateId, declaredTurn, INDEPENDENCE_STATUS.AWAITING, pendingDecisionId, formerMembership]
  );
  return Number(result.lastID);
}

async function findIndependenceCrisis(simulationId, crisisId) {
  const [row] = await all(
    'SELECT * FROM simulation_independence_crises WHERE simulation_id = ? AND id = ?;',
    [simulationId, crisisId]
  );
  return mapCrisis(row);
}

async function findOpenCrisisForRepublic(simulationId, republicStateId) {
  const [row] = await all(
    `SELECT * FROM simulation_independence_crises
     WHERE simulation_id = ? AND republic_state_id = ? AND status = ?
     ORDER BY id DESC LIMIT 1;`,
    [simulationId, republicStateId, INDEPENDENCE_STATUS.AWAITING]
  );
  return mapCrisis(row);
}

async function findOpenCrisisByDecision(simulationId, pendingDecisionId) {
  const [row] = await all(
    `SELECT * FROM simulation_independence_crises
     WHERE simulation_id = ? AND pending_decision_id = ? AND status = ?
     ORDER BY id DESC LIMIT 1;`,
    [simulationId, pendingDecisionId, INDEPENDENCE_STATUS.AWAITING]
  );
  return mapCrisis(row);
}

async function listOpenCrisesForConfederation(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT * FROM simulation_independence_crises
     WHERE simulation_id = ? AND confederation_state_id = ? AND status = ?
     ORDER BY id;`,
    [simulationId, confederationStateId, INDEPENDENCE_STATUS.AWAITING]
  );
  return rows.map(mapCrisis);
}

async function listOpenIndependenceCrises(simulationId) {
  const rows = await all(
    `SELECT * FROM simulation_independence_crises WHERE simulation_id = ? AND status = ? ORDER BY id;`,
    [simulationId, INDEPENDENCE_STATUS.AWAITING]
  );
  return rows.map(mapCrisis);
}

async function findCrisisByWarId(simulationId, warId) {
  const [row] = await all(
    `SELECT * FROM simulation_independence_crises
     WHERE simulation_id = ? AND war_id = ? LIMIT 1;`,
    [simulationId, Number(warId)]
  );
  return mapCrisis(row);
}

// Republike koje su proglasile nezavisnost u poslednjih `turns` poteza (REQ-SW-762).
async function listRecentlyIndependentStates(simulationId, turns) {
  const rows = await all(
    `SELECT DISTINCT c.republic_state_id FROM simulation_independence_crises c
     INNER JOIN simulations s ON s.id = c.simulation_id
     WHERE c.simulation_id = ? AND c.declared_turn >= s.turn_number - ?
       AND COALESCE(c.war_outcome, '') <> 'reintegration';`,
    [simulationId, turns]
  );
  return new Set(rows.map((row) => Number(row.republic_state_id)));
}

async function updateCrisisPendingDecision(crisisId, pendingDecisionId) {
  await run('UPDATE simulation_independence_crises SET pending_decision_id = ? WHERE id = ?;', [pendingDecisionId, crisisId]);
}

async function markCrisisWar(crisisId, { warId, responseTurn, splitPercent, targetArmyId }) {
  await run(
    `UPDATE simulation_independence_crises
     SET status = ?, war_id = ?, response_turn = ?, split_percent = ?, target_army_id = ? WHERE id = ?;`,
    [INDEPENDENCE_STATUS.WAR, warId, responseTurn, splitPercent, targetArmyId, crisisId]
  );
}

async function markCrisisPeaceful(crisisId, { passageTurns, splitPercent, targetArmyId, responseTurn }) {
  await run(
    `UPDATE simulation_independence_crises
     SET status = ?, passage_turns = ?, split_percent = ?, target_army_id = ?, response_turn = ?
     WHERE id = ?;`,
    [INDEPENDENCE_STATUS.PEACEFUL, passageTurns, splitPercent, targetArmyId ?? null, responseTurn, crisisId]
  );
}

async function saveCrisisVote(crisisId, summary) {
  await run('UPDATE simulation_independence_crises SET vote_summary = ? WHERE id = ?;', [JSON.stringify(summary), crisisId]);
}

export {
  findCrisisByWarId,
  findIndependenceCrisis,
  findOpenCrisisByDecision,
  findOpenCrisisForRepublic,
  insertIndependenceCrisis,
  listRecentlyIndependentStates,
  listOpenCrisesForConfederation,
  listOpenIndependenceCrises,
  mapCrisis,
  markCrisisPeaceful,
  markCrisisWar,
  saveCrisisVote,
  updateCrisisPendingDecision
};
