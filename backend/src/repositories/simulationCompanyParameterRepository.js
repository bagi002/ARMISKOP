import { all, run } from '../config/database.js';
import { AGENT_PARAMETERS, clampParameterValue, findParameterDefinition } from '../companies/agentParameterCatalog.js';

// Parametri agenta po kompaniji sa istorijom izmena i proverom verzije (REQ-SW-170).
function normalizeParameterRow(row) {
  const definition = findParameterDefinition(row.param_key);
  return {
    key: row.param_key,
    label: definition?.label ?? row.param_key,
    changedBy: definition?.changedBy ?? 'gm',
    step: definition?.step ?? 0,
    value: Number(row.value),
    initial: Number(row.initial_value),
    // Jedine granice su logicke granice iz kataloga; stari raspon firme u koloni se ne koristi.
    min: definition?.min ?? Number(row.min_value),
    max: definition?.max ?? Number(row.max_value),
    source: row.source,
    reason: row.reason,
    cooldownUntil: row.cooldown_until === null ? null : Number(row.cooldown_until),
    version: Number(row.version),
    updatedTurn: Number(row.updated_turn)
  };
}

async function listParameters(companyId) {
  const rows = await all('SELECT * FROM simulation_company_parameters WHERE company_id = ?;', [companyId]);
  const order = new Map(AGENT_PARAMETERS.map((definition, index) => [definition.key, index]));
  return rows.map(normalizeParameterRow).sort((left, right) => (order.get(left.key) ?? 99) - (order.get(right.key) ?? 99));
}

async function insertInitialParameters(companyId, parameters, turn) {
  for (const parameter of parameters) {
    await run(
      `INSERT OR IGNORE INTO simulation_company_parameters (company_id, param_key, value, initial_value, min_value, max_value, updated_turn)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [companyId, parameter.key, parameter.value, parameter.initial, parameter.min, parameter.max, turn]
    );
  }
}

// Izmena vrednosti (uvek unutar logickih granica); zastareli predlog (verzija) ne prepisuje noviju izmenu.
async function updateParameter(companyId, key, { value, source, reason, turn, expectedVersion = null, cooldownUntil }) {
  const [row] = await all('SELECT * FROM simulation_company_parameters WHERE company_id = ? AND param_key = ?;', [companyId, key]);
  if (!row) throw new Error(`Parametar ${key} nije pronađen.`);
  const current = normalizeParameterRow(row);

  if (expectedVersion !== null && Number(expectedVersion) !== current.version) {
    const conflict = new Error('Parametar je u međuvremenu promijenjen; osvježi prikaz.');
    conflict.code = 'parameter_version_conflict';
    throw conflict;
  }

  const nextValue = clampParameterValue(key, value === undefined ? current.value : value);

  await run(
    `UPDATE simulation_company_parameters SET value = ?, min_value = ?, max_value = ?, source = ?, reason = ?, updated_turn = ?,
       cooldown_until = COALESCE(?, cooldown_until), version = version + 1 WHERE company_id = ? AND param_key = ?;`,
    [nextValue, current.min, current.max, source, reason ?? '', turn, cooldownUntil ?? null, companyId, key]
  );
  await run(
    `INSERT INTO simulation_company_parameter_changes (company_id, param_key, old_value, new_value, old_min, old_max, new_min, new_max, source, reason, turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [companyId, key, current.value, nextValue, current.min, current.max, current.min, current.max, source, reason ?? '', turn]
  );
  return { ...current, value: nextValue, version: current.version + 1 };
}

async function listParameterChanges(companyId, limit = 50) {
  const rows = await all('SELECT * FROM simulation_company_parameter_changes WHERE company_id = ? ORDER BY id DESC LIMIT ?;', [companyId, limit]);
  return rows.map((row) => ({
    id: Number(row.id), key: row.param_key, oldValue: Number(row.old_value), newValue: Number(row.new_value),
    source: row.source, reason: row.reason, turn: Number(row.turn)
  }));
}

export { insertInitialParameters, listParameterChanges, listParameters, updateParameter };
