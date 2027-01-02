import { all, run } from '../config/database.js';
import { decayFactoryXp, withResearchNetwork } from '../../../shared/economy/index.js';
import { mapDevelopmentCompanyRow } from '../models/developmentCompanyModel.js';
import { listCompanyEngineersByCompany } from './developmentCompanyEngineerRepository.js';

// Razvojne kompanije uvijek dolaze sa svojim inženjerima (prihod i popunjena mjesta).
async function listDevelopmentCompanies(simulationId) {
  const rows = await all('SELECT * FROM simulation_development_companies WHERE simulation_id = ? ORDER BY city_id ASC, id ASC;', [
    simulationId
  ]);
  if (rows.length === 0) return [];
  const engineers = await listCompanyEngineersByCompany(simulationId);
  const companies = rows.map(mapDevelopmentCompanyRow).map((company) => ({ ...company, engineers: engineers.get(company.id) ?? [] }));
  // Mreža telekomunikacija važi među kompanijama istog grada (REQ-SW-1721).
  return [...groupDevelopmentCompaniesByCity(companies).values()].flatMap(withResearchNetwork);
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
// Energetika države koja drži grad usporava pad (REQ-SW-1696). effectsOf: država -> učinci tehnologije.
async function decayDevelopmentCompanies(simulationId, effectsOf) {
  const holders = new Map((await all('SELECT id, state_id FROM simulation_cities WHERE simulation_id = ?;', [simulationId]))
    .map((row) => [Number(row.id), Number(row.state_id)]));
  for (const company of await listDevelopmentCompanies(simulationId)) {
    const { decayFactor } = effectsOf(holders.get(company.cityId));
    await updateDevelopmentCompanyXp(company.id, decayFactoryXp(company.xp, 1 - decayFactor));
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
