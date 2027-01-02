import { all } from '../../config/database.js';

// Uski upiti o inženjerima za centre (REQ-SW-1616): bez karijera i ostalih kolona, jer se čitaju mnogo puta u potezu.
async function listCenterEngineers(simulationId) {
  const rows = await all(
    `SELECT id, first_name, last_name, level, profession, workplace_id, work_perks FROM simulation_engineers
     WHERE simulation_id = ? AND workplace_type = 'science' ORDER BY level DESC, id;`,
    [simulationId]
  );
  return rows.map((row) => ({
    id: Number(row.id), firstName: row.first_name, lastName: row.last_name, level: Number(row.level),
    profession: row.profession ?? null, workplaceType: 'science', workplaceId: Number(row.workplace_id), workPerks: JSON.parse(row.work_perks ?? '[]')
  }));
}

// Po državi rada i struci: koliko ih čeka posao, a koliko radi u fabrici. Vlada i diplomate se ne računaju kao slobodni.
async function countEngineersByState(simulationId) {
  const rows = await all(
    `SELECT e.work_state_id AS state_id, e.profession,
       SUM(CASE WHEN e.factory_id IS NULL AND e.workplace_type IS NULL AND p.engineer_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM simulation_embassy_diplomats d WHERE d.engineer_id = e.id) THEN 1 ELSE 0 END) AS waiting,
       SUM(CASE WHEN e.factory_id IS NOT NULL THEN 1 ELSE 0 END) AS in_factory
     FROM simulation_engineers e
     LEFT JOIN simulation_government_posts p ON p.engineer_id = e.id
     WHERE e.simulation_id = ? GROUP BY e.work_state_id, e.profession;`,
    [simulationId]
  );
  return rows.map((row) => ({
    stateId: Number(row.state_id), profession: row.profession, waiting: Number(row.waiting), inFactory: Number(row.in_factory)
  }));
}

export { countEngineersByState, listCenterEngineers };
