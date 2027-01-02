import { all, run } from '../config/database.js';
import { decayFactoryXp } from '../../../shared/economy/index.js';
import { mapDevelopmentCompanyRow } from '../models/developmentCompanyModel.js';
import { listCompanyEngineersByCompany } from './developmentCompanyEngineerRepository.js';

// Razvojne kompanije uvijek dolaze sa svojim inženjerima (prihod i popunjena mjesta).
async function listDevelopmentCompanies(simulationId) {
  const rows = await all('SELECT * FROM simulation_development_companies WHERE simulation_id = ? ORDER BY city_id ASC, id ASC;', [
    simulationId
  ]);
  if (rows.length === 0) return [];
  const engineers = await listCompanyEngineersByCompany(simulationId);
  return rows.map(mapDevelopmentCompanyRow).map((company) => ({ ...company, engineers: engineers.get(company.id) ?? [] }));
}

function groupDevelopmentCompaniesByCity(companies) {
  const byCity = new Map();
  companies.forEach((company) => byCity.set(company.cityId, [...(byCity.get(company.cityId) ?? []), company]));
  return byCity;
}

async function listDevelopmentCompanyNames(simulationId) {
  const rows = await all('SELECT name FROM simulation_development_companies WHERE simulation_id = ?;', [simulationId]);
  return rows.map((row) => row.name);
}

async function insertDevelopmentCompany(simulationId, cityId, { typeKey, name, turnNumber }) {
  const result = await run(
    'INSERT INTO simulation_development_companies (simulation_id, city_id, type_key, name, xp, built_turn) VALUES (?, ?, ?, ?, 0, ?);',
    [simulationId, cityId, typeKey, name, turnNumber]
  );
  return Number(result.lastID);
}

async function updateDevelopmentCompanyXp(companyId, xp) {
  await run('UPDATE simulation_development_companies SET xp = ? WHERE id = ?;', [xp, companyId]);
}

async function updateDevelopmentCompanyName(companyId, name) {
  await run('UPDATE simulation_development_companies SET name = ? WHERE id = ?;', [name, companyId]);
}

// Pad XP-a u potezu, isti kao kod fabrike; prazna kompanija propada jednako.
async function decayDevelopmentCompanies(simulationId) {
  for (const company of await listDevelopmentCompanies(simulationId)) {
    await updateDevelopmentCompanyXp(company.id, decayFactoryXp(company.xp));
  }
}

export {
  decayDevelopmentCompanies,
  groupDevelopmentCompaniesByCity,
  insertDevelopmentCompany,
  listDevelopmentCompanies,
  listDevelopmentCompanyNames,
  updateDevelopmentCompanyName,
  updateDevelopmentCompanyXp
};
