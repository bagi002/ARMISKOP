import { all, run } from '../config/database.js';

function mapRuleRow(ruleRow) {
  return {
    id: Number(ruleRow.id),
    resolutionId: Number(ruleRow.resolution_id),
    kind: ruleRow.rule_kind,
    type: ruleRow.rule_type,
    category: ruleRow.category ?? null,
    amount: ruleRow.amount === null ? null : Number(ruleRow.amount)
  };
}

async function insertUnResolutionRules(simulationId, resolutionId, rules) {
  for (const rule of rules) {
    await run(
      `
        INSERT INTO simulation_un_resolution_rules (
          simulation_id,
          resolution_id,
          rule_kind,
          rule_type,
          category,
          amount
        )
        VALUES (?, ?, ?, ?, ?, ?);
      `,
      [simulationId, resolutionId, rule.kind, rule.type, rule.category, rule.amount]
    );
  }
}

async function listUnResolutionRuleRows(simulationId) {
  return all(
    `
      SELECT id, resolution_id, rule_kind, rule_type, category, amount
      FROM simulation_un_resolution_rules
      WHERE simulation_id = ?
      ORDER BY resolution_id ASC, rule_kind ASC, rule_type ASC, category ASC, id ASC;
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
