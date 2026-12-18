import { all, run } from '../../config/database.js';

// Veta clanica KF (REQ-SW-897): upis iskoristenog veta i citanje po odluci i po clanici.
async function insertVeto({ simulationId, memberStateId, subjectKind, subjectId, blocked, turnNumber }) {
  await run(
    `INSERT INTO simulation_confederation_vetoes (simulation_id, member_state_id, subject_kind, subject_id, blocked, used_turn)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [simulationId, memberStateId, subjectKind, subjectId, blocked, turnNumber]
  );
}

async function listSubjectVetoes(simulationId, subjectKind, subjectId) {
  const rows = await all(
    `SELECT member_state_id, blocked, used_turn FROM simulation_confederation_vetoes
     WHERE simulation_id = ? AND subject_kind = ? AND subject_id = ? ORDER BY id;`,
    [simulationId, subjectKind, subjectId]
  );
  return rows.map((row) => ({ memberStateId: Number(row.member_state_id), blocked: row.blocked, turn: Number(row.used_turn) }));
}

// Map memberStateId -> potez zadnjeg veta.
async function loadLastVetoTurns(simulationId, memberIds) {
  if (!memberIds.length) return new Map();
  const rows = await all(
    `SELECT member_state_id, MAX(used_turn) AS last_turn FROM simulation_confederation_vetoes
     WHERE simulation_id = ? AND member_state_id IN (${memberIds.map(() => '?').join(',')}) GROUP BY member_state_id;`,
    [simulationId, ...memberIds]
  );
  return new Map(rows.map((row) => [Number(row.member_state_id), Number(row.last_turn)]));
}

export { insertVeto, listSubjectVetoes, loadLastVetoTurns };
