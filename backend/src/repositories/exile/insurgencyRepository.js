import { all } from '../../config/database.js';

// Aktivni ustanci (REQ-SW-881..884): rat iz ustanka jos traje i ustanicka drzava je u njemu aktivna.
const ACTIVE_UPRISINGS_SQL = `
  SELECT u.state_id, u.target_state_id, u.nationality_state_id, u.war_id
  FROM simulation_uprisings u
  INNER JOIN simulation_wars w ON w.id = u.war_id AND w.status = 'active'
  INNER JOIN simulation_war_participants p ON p.war_id = w.id AND p.state_id = u.state_id AND p.status = 'active'
  WHERE u.simulation_id = ?`;

// [{ stateId, targetStateId, nationalityId, warId }] - jedan zapis po ustanicku drzavi (najnoviji ustanak).
async function listActiveInsurgencies(simulationId) {
  const rows = await all(`${ACTIVE_UPRISINGS_SQL} ORDER BY u.id DESC;`, [simulationId]);
  const byState = new Map();
  rows.forEach((row) => {
    const stateId = Number(row.state_id);
    if (byState.has(stateId)) return;
    byState.set(stateId, {
      stateId, targetStateId: Number(row.target_state_id), nationalityId: Number(row.nationality_state_id), warId: Number(row.war_id)
    });
  });
  return [...byState.values()];
}

// Rat pokrenut ustankom jos traje, i broj jedinica drzave.
async function loadInsurgency(simulationId, stateId) {
  const [war] = await all(`${ACTIVE_UPRISINGS_SQL} AND u.state_id = ? LIMIT 1;`, [simulationId, stateId]);
  if (!war) return { uprisingWarActive: false, unitCount: 0, targetStateId: null };
  const [row] = await all(
    `SELECT COUNT(*) AS units FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE a.simulation_id = ? AND a.state_id = ? AND g.group_type = 'unit' AND COALESCE(g.is_default, 0) = 0;`,
    [simulationId, stateId]
  );
  return { uprisingWarActive: true, unitCount: Number(row.units), targetStateId: Number(war.target_state_id) };
}

export { listActiveInsurgencies, loadInsurgency };
