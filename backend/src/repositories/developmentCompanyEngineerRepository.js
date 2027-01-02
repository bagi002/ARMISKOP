import { all } from '../config/database.js';

// Inženjeri razvojnih kompanija po kompaniji; zaposlenje čuva model radnog mjesta (#1179).
async function listCompanyEngineersByCompany(simulationId) {
  const rows = await all(
    `SELECT id, workplace_id, first_name, last_name, level, profession, skill, work_perks FROM simulation_engineers
     WHERE simulation_id = ? AND workplace_type = 'development' ORDER BY level DESC, id ASC;`,
    [simulationId]
  );
  const byCompany = new Map();
  rows.forEach((row) => {
    const companyId = Number(row.workplace_id);
    if (!byCompany.has(companyId)) byCompany.set(companyId, []);
    byCompany.get(companyId).push({
      id: Number(row.id), firstName: row.first_name, lastName: row.last_name, level: Number(row.level),
      profession: row.profession, skill: row.skill, workPerks: JSON.parse(row.work_perks ?? '[]')
    });
  });
  return byCompany;
}

export { listCompanyEngineersByCompany };
