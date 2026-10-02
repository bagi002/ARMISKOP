import { all, run } from '../config/database.js';

function mapRuleRow(ruleRow) {
  const isTargeted = ruleRow.target_scope === 'state' && ruleRow.target_state_id !== null;

  return {
    id: Number(ruleRow.id),
    resolutionId: Number(ruleRow.resolution_id),
    kind: ruleRow.rule_kind,
    type: ruleRow.rule_type,
    category: ruleRow.category ?? null,
    amount: ruleRow.amount === null ? null : Number(ruleRow.amount),
    targetScope: isTargeted ? 'state' : 'global',
    targetStateId: isTargeted ? Number(ruleRow.target_state_id) : null,
    targetStateName: isTargeted ? ruleRow.target_state_name ?? 'Obrisana drzava' : null
  };
}

async function insertUnResolutionRules(simulationId, resolutionId, rules) {
  for (const rule of rules) {
    const isTargeted = rule.targetScope === 'state';

    await run(
      `
        INSERT INTO simulation_un_resolution_rules (
          simulation_id,
          resolution_id,
          rule_kind,
          rule_type,
          category,
          amount,
          target_scope,
          target_state_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        resolutionId,
        rule.kind,
        rule.type,
        rule.category,
        rule.amount,
        isTargeted ? 'state' : 'global',
        isTargeted ? rule.targetStateId : null
      ]
    );
  }
}

async function listUnResolutionRuleRows(simulationId) {
  return all(
    `
      SELECT rule.id, rule.resolution_id, rule.rule_kind, rule.rule_type, rule.category, rule.amount,
        rule.target_scope, rule.target_state_id, target_state.name AS target_state_name
      FROM simulation_un_resolution_rules rule
      LEFT JOIN simulation_states target_state ON target_state.id = rule.target_state_id
      WHERE rule.simulation_id = ?
      ORDER BY rule.resolution_id ASC, rule.rule_kind ASC, rule.rule_type ASC, rule.category ASC, rule.id ASC;
    `,
    [simulationId]
  );
}

async function mapUnResolutionRulesByResolutionId(simulationId) {
  const ruleRows = await listUnResolutionRuleRows(simulationId);
  const rulesByResolutionId = new Map();

  for (const ruleRow of ruleRows) {
    const resolutionId = Number(ruleRow.resolution_id);

    if (!rulesByResolutionId.has(resolutionId)) {
      rulesByResolutionId.set(resolutionId, []);
    }

    rulesByResolutionId.get(resolutionId).push(mapRuleRow(ruleRow));
  }

  return rulesByResolutionId;
}

export { insertUnResolutionRules, listUnResolutionRuleRows, mapUnResolutionRulesByResolutionId };
