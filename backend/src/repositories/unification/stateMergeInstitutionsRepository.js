import { all, run } from '../../config/database.js';
import { mergeEmbassies } from '../embassy/embassyLifecycleRepository.js';
import { transferKinSponsorship } from '../nationality/kinMovementRepository.js';

// Vlada, inzenjeri, UN i odluke na cekanju pripojene drzave (REQ-SW-643).
async function mergeGovernment(simulationId, hostId, absorbedId) {
  // Generali prate vlasnika vojske (posle moveArmies); ne prebacuj generale cija vojska nije na hostu.
  await run(
    `UPDATE OR IGNORE simulation_mandates SET state_id = ?
     WHERE state_id = ? AND post LIKE 'general:%'
       AND army_id IN (SELECT id FROM simulation_armies WHERE state_id = ?);`,
    [hostId, absorbedId, hostId]
  );
  await run(
    `UPDATE OR IGNORE simulation_mandate_posts SET state_id = ?
     WHERE state_id = ? AND post LIKE 'general:%'
       AND CAST(SUBSTR(post, 9) AS INTEGER) IN (SELECT id FROM simulation_armies WHERE state_id = ?);`,
    [hostId, absorbedId, hostId]
  );
  for (const table of ['simulation_mandates', 'simulation_mandate_posts', 'simulation_government_posts']) {
    await run(`DELETE FROM ${table} WHERE state_id = ?;`, [absorbedId]);
  }
  await run('DELETE FROM simulation_defense_cycles WHERE state_id = ?;', [absorbedId]);
  await run(
    `UPDATE simulation_general_goals SET state_id = ?
     WHERE simulation_id = ? AND state_id = ?
       AND army_id IN (SELECT id FROM simulation_armies WHERE state_id = ?);`,
    [hostId, simulationId, absorbedId, hostId]
  );
  await run('DELETE FROM simulation_general_goals WHERE simulation_id = ? AND state_id = ?;', [simulationId, absorbedId]);
  // Poravnaj state_id generala sa vlasnikom vojske (REQ-SW-689).
  await run(
    `UPDATE simulation_mandates
     SET state_id = (SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_mandates.army_id)
     WHERE simulation_id = ? AND army_id IS NOT NULL AND option_key LIKE 'general.%'
       AND state_id != (SELECT a.state_id FROM simulation_armies a WHERE a.id = simulation_mandates.army_id);`,
    [simulationId]
  );
  for (const column of ['home_state_id', 'work_state_id', 'nationality_state_id']) {
    await run(`UPDATE simulation_engineers SET ${column} = ? WHERE simulation_id = ? AND ${column} = ?;`, [hostId, simulationId, absorbedId]);
  }
}

// Aktivne mjere prelaze, da se sankcija ne izbjegne pripajanjem; clanstvo i glas pripojene prestaju.
async function mergeUn(simulationId, hostId, absorbedId) {
  const live = "SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? AND status IN ('pending', 'adopted')";
  await run(
    `UPDATE OR IGNORE simulation_un_resolution_rules SET target_state_id = ?
     WHERE target_state_id = ? AND resolution_id IN (${live});`,
    [hostId, absorbedId, simulationId]
  );
  await run(
    `UPDATE OR IGNORE simulation_un_resolutions SET target_state_id = ?
     WHERE target_state_id = ? AND id IN (${live});`,
    [hostId, absorbedId, simulationId]
  );
  for (const measure of await all(`SELECT id, state_ids FROM simulation_un_resolution_measures WHERE resolution_id IN (${live});`, [simulationId])) {
    const ids = JSON.parse(measure.state_ids).map(Number);
    if (!ids.includes(absorbedId)) continue;
    const moved = [...new Set(ids.map((id) => (id === absorbedId ? hostId : id)))];
    await run('UPDATE simulation_un_resolution_measures SET state_ids = ? WHERE id = ?;', [JSON.stringify(moved), measure.id]);
  }
  await run(
    "UPDATE simulation_un_peacekeeping_contingents SET contributor_state_id = ? WHERE simulation_id = ? AND contributor_state_id = ? AND status = 'active';",
    [hostId, simulationId, absorbedId]
  );
  await run('DELETE FROM simulation_un_memberships WHERE simulation_id = ? AND state_id = ?;', [simulationId, absorbedId]);
  await run(
    "UPDATE simulation_un_membership_requests SET status = 'rejected' WHERE simulation_id = ? AND state_id = ? AND status = 'pending';",
    [simulationId, absorbedId]
  );
  for (const [table, column, parent] of [
    ['simulation_un_resolution_votes', 'resolution_id', 'simulation_un_resolutions'],
    ['simulation_un_membership_request_votes', 'request_id', 'simulation_un_membership_requests']
  ]) {
    await run(
      `DELETE FROM ${table} WHERE voter_state_id = ?
         AND ${column} IN (SELECT id FROM ${parent} WHERE simulation_id = ? AND status = 'pending');`,
      [absorbedId, simulationId]
    );
  }
}

function referencesState(value, stateId, key = '') {
  if (Array.isArray(value)) return value.some((item) => referencesState(item, stateId, key));
  if (value && typeof value === 'object') return Object.entries(value).some(([field, item]) => referencesState(item, stateId, field));
  return /state_?ids?$/i.test(key) && Number(value) === stateId;
}

async function closeOpenDecisions(simulationId, absorbedId, turn) {
  const note = 'Drzava se ujedinila sa drugom.';
  for (const row of await all(
    "SELECT id, state_id, payload_json FROM simulation_pending_decisions WHERE simulation_id = ? AND status = 'pending';",
    [simulationId]
  )) {
    if (Number(row.state_id) !== absorbedId && !referencesState(JSON.parse(row.payload_json), absorbedId)) continue;
    await run("UPDATE simulation_pending_decisions SET status = 'expired', resolved_turn = ?, result_note = ? WHERE id = ?;", [turn, note, row.id]);
  }
  for (const row of await all(
    "SELECT id, payload_json, required_ai_state_ids FROM simulation_multiplayer_proposals WHERE simulation_id = ? AND status = 'pending';",
    [simulationId]
  )) {
    const record = { payload: JSON.parse(row.payload_json), aiStateIds: JSON.parse(row.required_ai_state_ids) };
    if (!referencesState(record, absorbedId)) continue;
    await run("UPDATE simulation_multiplayer_proposals SET status = 'cancelled', resolved_turn = ?, result_message = ? WHERE id = ?;", [turn, note, row.id]);
  }
}

async function mergeStateInstitutions(simulationId, { host, absorbed, turn }) {
  await mergeGovernment(simulationId, host.id, absorbed.id);
  await transferKinSponsorship(simulationId, host.id, absorbed.id);
  await mergeEmbassies(simulationId, host.id, absorbed.id, turn);
  await mergeUn(simulationId, host.id, absorbed.id);
  await closeOpenDecisions(simulationId, absorbed.id, turn);
}

export { mergeStateInstitutions };
