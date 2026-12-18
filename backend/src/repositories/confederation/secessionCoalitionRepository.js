import { all } from '../../config/database.js';

// Ulazi uskladjenog otcjepljenja (Issue #338, REQ-SW-860..864): dogovori republika i strane drzave.

function pactRefPrefix(confederationId) {
  return `secession_pact:${Number(confederationId)}:`;
}

// Republike sa kojima republika ima dogovor o zajednickom izlasku iz ove KF.
async function listSecessionPactPartnerIds(simulationId, confederationId, stateId) {
  const rows = await all(
    `SELECT state_a_id, state_b_id FROM simulation_relation_events
      WHERE simulation_id = ? AND kind = 'secession_pact' AND ref_key LIKE ? AND (state_a_id = ? OR state_b_id = ?);`,
    [simulationId, `${pactRefPrefix(confederationId)}%`, Number(stateId), Number(stateId)]
  );
  return new Set(rows.map((row) => Number(Number(row.state_a_id) === Number(stateId) ? row.state_b_id : row.state_a_id)));
}

// Redovne drzave van zadatog skupa (KF, clanice, republike KF): kandidati za stranu podrsku.
async function listOutsideStates(simulationId, excludeIds) {
  const rows = await all(
    `SELECT id, name FROM simulation_states
      WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL ORDER BY id;`,
    [simulationId]
  );
  const excluded = new Set([...excludeIds].map(Number));
  return rows.filter((row) => !excluded.has(Number(row.id))).map((row) => ({ stateId: Number(row.id), name: row.name }));
}

// Drzave koje vodi igrac: dogovor sa njima nastaje samo uz njihov pristanak (Issue #371).
async function listPlayerStateIds(simulationId) {
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NOT NULL AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.id)));
}

export { listOutsideStates, listPlayerStateIds, listSecessionPactPartnerIds, pactRefPrefix };
