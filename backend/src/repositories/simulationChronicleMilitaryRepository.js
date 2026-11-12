import { all } from '../config/database.js';

// Rezervni sastav za snimak hronike (REQ-SW-302): { groupId: status } za grupe sa formation_status.
async function loadChronicleFormations(simulationId) {
  const rows = await all(
    `SELECT id, formation_status FROM simulation_army_groups
     WHERE simulation_id = ? AND formation_status IS NOT NULL;`,
    [simulationId]
  );
  return Object.fromEntries(rows.map((row) => [row.id, row.formation_status]));
}

// Grupe iz prethodnog snimka koje vise nisu rezervni sastav, a i dalje postoje: presle su u aktivni sastav.
async function listActivatedFormationGroups(simulationId, groupIds) {
  if (groupIds.length === 0) return [];
  const placeholders = groupIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT g.id, g.name, a.id AS army_id, a.name AS army_name, a.state_id, s.name AS state_name
     FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id
     INNER JOIN simulation_states s ON s.id = a.state_id
     WHERE g.simulation_id = ? AND g.formation_status IS NULL AND g.id IN (${placeholders})
     ORDER BY s.name, a.name, g.name;`,
    [simulationId, ...groupIds]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    army: { id: Number(row.army_id), name: row.army_name },
    state: { id: Number(row.state_id), name: row.state_name }
  }));
}

export { listActivatedFormationGroups, loadChronicleFormations };
