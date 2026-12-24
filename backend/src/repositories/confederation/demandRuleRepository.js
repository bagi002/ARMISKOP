import { all, run } from '../../config/database.js';

// Trajna pravila za zahtjeve republika (REQ-SW-1444).
const mapRule = (row) => ({
  id: Number(row.id), simulationId: Number(row.simulation_id), stateId: Number(row.state_id),
  memberId: row.member_state_id === null ? null : Number(row.member_state_id), memberName: row.member_name ?? null,
  thresholdPercent: Number(row.threshold_percent), above: row.above_answer, below: row.below_answer,
  asksWhenCold: Number(row.asks_when_cold) === 1, isActive: Number(row.is_active) === 1, createdTurn: Number(row.created_turn)
});

// Pravilo republike koja je napustila konfederaciju ne važi i ne prikazuje se. Bez stateId čita cijelu partiju.
async function listDemandRules(simulationId, stateId = null) {
  const rows = await all(
    `SELECT r.*, member.name AS member_name
       FROM simulation_demand_rules r
       LEFT JOIN simulation_confederation_members scm ON scm.member_state_id = r.member_state_id AND scm.confederation_state_id = r.state_id
       LEFT JOIN simulation_states member ON member.id = scm.member_state_id
      WHERE r.simulation_id = ? AND (? IS NULL OR r.state_id = ?) AND (r.member_state_id IS NULL OR scm.member_state_id IS NOT NULL)
      ORDER BY r.member_state_id IS NOT NULL, member.name, r.id;`,
    [simulationId, stateId, stateId]
  );
  return rows.map(mapRule);
}

async function replaceDemandRule({ simulationId, stateId, memberId, thresholdPercent, above, below, asksWhenCold, createdTurn }) {
  await run('DELETE FROM simulation_demand_rules WHERE state_id = ? AND IFNULL(member_state_id, 0) = ?;', [stateId, memberId ?? 0]);
  await run(
    `INSERT INTO simulation_demand_rules (simulation_id, state_id, member_state_id, threshold_percent, above_answer, below_answer, asks_when_cold, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, memberId, thresholdPercent, above, below, asksWhenCold ? 1 : 0, createdTurn]
  );
}

const setDemandRuleActive = (ruleId, isActive) => run('UPDATE simulation_demand_rules SET is_active = ? WHERE id = ?;', [isActive ? 1 : 0, ruleId]);
const deleteDemandRule = (ruleId) => run('DELETE FROM simulation_demand_rules WHERE id = ?;', [ruleId]);

async function insertDemandRuleAnswer({ decisionId, simulationId, stateId, memberName, turnNumber, answer, contributionPercent }) {
  await run(
    `INSERT OR IGNORE INTO simulation_demand_rule_answers (decision_id, simulation_id, state_id, member_name, turn_number, answer, contribution_percent, relation_delta)
     SELECT ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT SUM(relation_delta) FROM simulation_relation_events
       WHERE simulation_id = ? AND ref_key IN ('rights-demand-accept:' || ?, 'rights-demand-reject:' || ?)), 0);`,
    [decisionId, simulationId, stateId, memberName, turnNumber, answer, contributionPercent, simulationId, decisionId, decisionId]
  );
}

async function listDemandRuleAnswers(stateId, turnNumber) {
  const rows = await all(
    'SELECT decision_id, member_name, answer, contribution_percent, relation_delta FROM simulation_demand_rule_answers WHERE state_id = ? AND turn_number = ? ORDER BY member_name;',
    [stateId, turnNumber]
  );
  return rows.map((row) => ({
    decisionId: Number(row.decision_id), memberName: row.member_name, answer: row.answer,
    contributionPercent: row.contribution_percent === null ? null : Number(row.contribution_percent), relationDelta: Number(row.relation_delta)
  }));
}

export { deleteDemandRule, insertDemandRuleAnswer, listDemandRuleAnswers, listDemandRules, replaceDemandRule, setDemandRuleActive };
