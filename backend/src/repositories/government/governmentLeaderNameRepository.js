import { createRandom } from '../../../../shared/map/prng.js';
import { ENGINEER_FIRST_NAMES, pickEngineerName } from '../../../../shared/education/index.js';
import { all } from '../../config/database.js';

const FORCED_LEADER_NAME = 'Niki';

// REQ-SW-457 uklonjen (REQ-SW-557): ime Niki se vise ne forsira.
// Jednokratno: svi inzenjeri sa first_name Niki dobijaju ime iz baze (deterministicki po id).
async function clearForcedNikiNames(runSql, { simulationId = null } = {}) {
  const rows = simulationId == null
    ? await all('SELECT id FROM simulation_engineers WHERE first_name = ?;', [FORCED_LEADER_NAME])
    : await all(
      'SELECT id FROM simulation_engineers WHERE first_name = ? AND simulation_id = ?;',
      [FORCED_LEADER_NAME, simulationId]
    );
  for (const row of rows) {
    const { firstName } = pickEngineerName(createRandom(`clear-niki:${row.id}`));
    const safeName = firstName === FORCED_LEADER_NAME
      ? ENGINEER_FIRST_NAMES.find((name) => name !== FORCED_LEADER_NAME) ?? 'Marko'
      : firstName;
    await runSql('UPDATE simulation_engineers SET first_name = ? WHERE id = ?;', [safeName, row.id]);
  }
}

// Zadrzano ime za pozive iz sheme / imenovanja: sada samo cisti staro forsiranje.
async function applyGovernmentLeaderName(runSql, options = {}) {
  await clearForcedNikiNames(runSql, options);
}

export { applyGovernmentLeaderName, clearForcedNikiNames };
