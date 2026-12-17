import { all } from '../../config/database.js';
import { RIGHTS_ANSWER_KIND, buildRightsAnswerDetail, describeRightsOutcome } from '../../../../shared/confederation/index.js';
import { resolvePendingExpiry } from '../../../../shared/government/index.js';
import { insertPendingDecision } from '../government/pendingDecisionRepository.js';
import { findMemberRules } from './confederationRulesRepository.js';

// Depesa igracu-clanici za svaki zahtjev zatvoren u ovom potezu (REQ-SW-664); ponovni poziv ne pravi duplikat.
// baselines: { [demandId]: pravila clanice prije odgovora } za prikaz "prije -> poslije" (REQ-SW-852).
async function insertRightsAnswers(simulationId, turnNumber, baselines = {}) {
  const rows = await all(
    `SELECT d.id, d.status, d.result_note, d.payload_json, d.state_id, member.id AS member_id, kf.name AS kf_name
       FROM simulation_pending_decisions d
       JOIN simulation_states kf ON kf.id = d.state_id
       JOIN simulation_states member ON member.id = json_extract(d.payload_json, '$.memberId')
        AND member.simulation_id = d.simulation_id
      WHERE d.simulation_id = ? AND d.kind = 'confederation_rights_demand'
        AND d.status <> 'pending' AND d.resolved_turn = ?
        AND member.player_id IS NOT NULL AND member.absorbed_into_state_id IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM simulation_pending_decisions answer
           WHERE answer.simulation_id = d.simulation_id AND answer.kind = ?
             AND json_extract(answer.payload_json, '$.demandId') = d.id);`,
    [simulationId, turnNumber, RIGHTS_ANSWER_KIND]
  );
  for (const row of rows) {
    const { contributionPercent, rules } = JSON.parse(row.payload_json);
    const before = baselines[row.id] ?? null;
    const after = before ? await findMemberRules(simulationId, Number(row.member_id)) : null;
    const detail = buildRightsAnswerDetail({ outcome: row.status, request: { contributionPercent, rules }, before, after });
    await insertPendingDecision({
      simulationId,
      stateId: Number(row.member_id),
      post: 'foreign',
      optionKey: 'foreign.confederation',
      kind: RIGHTS_ANSWER_KIND,
      payload: {
        demandId: Number(row.id),
        confederationId: Number(row.state_id),
        outcome: row.status,
        note: row.result_note,
        request: { contributionPercent, rules },
        detail
      },
      summary: `Odgovor ${row.kf_name} na tvoj predlog: ${detail.headline.replace(/^Predlog /, '').toLowerCase()}.`,
      createdTurn: turnNumber,
      expiresTurn: resolvePendingExpiry(turnNumber)
    });
  }
}

async function findLatestRightsDemand(simulationId, confederationId, memberId) {
  const [row] = await all(
    `SELECT * FROM simulation_pending_decisions
      WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_rights_demand'
        AND json_extract(payload_json, '$.memberId') = ?
      ORDER BY id DESC LIMIT 1;`,
    [simulationId, confederationId, memberId]
  );
  if (!row) return null;
  return {
    status: row.status,
    payload: JSON.parse(row.payload_json),
    createdTurn: Number(row.created_turn),
    expiresTurn: Number(row.expires_turn),
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    note: row.result_note
  };
}

export { findLatestRightsDemand, insertRightsAnswers };
