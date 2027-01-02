import {
  MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION,
  STATE_EXPENSE,
  findDevelopmentCompanyType,
  isDevelopmentCompanyTypeUnlocked,
  isNameTaken,
  pickDefaultDevelopmentCompanyName,
  resolveDevelopmentCompanyBuildCost,
  resolveDevelopmentCompanyInvestmentCost
} from '../../../../shared/economy/index.js';
import { findTechnologyBranch } from '../../../../shared/science/technologyPolicy.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import { debitStateBudget, findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import {
  insertDevelopmentCompany,
  listDevelopmentCompanies,
  listDevelopmentCompanyNames,
  updateDevelopmentCompanyName,
  updateDevelopmentCompanyXp
} from '../../repositories/developmentCompanyRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { resolveCityOccupation } from '../../models/simulationCityOccupationModel.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { buildCityRecord, loadCityOrThrow, loadEconomySimulation } from '../simulationEconomyService.js';
import { resolveInvestmentPayer } from '../confederationInvestmentPayer.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { normalizeDevelopmentName, normalizeDevelopmentXpPoints, parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadTechnologyLevels } from '../science/technologyChanges.js';

// Igračeve radnje nad razvojnom kompanijom (REQ-SW-1635): otvaranje, ulaganje i preimenovanje. Nema radnje nad inženjerom.
async function runCompanyAction(simulationIdValue, cityIdValue, action) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const city = await loadCityOrThrow(simulation.id, cityIdValue);
  await withTransaction(() => action(simulation, city));
  return buildCityRecord(simulation, city.id);
}

async function charge(stateId, amount, actionLabel) {
  const category = STATE_EXPENSE.DEVELOPMENT_COMPANY_INVESTMENT;
  if (!(await debitStateBudget(stateId, amount, category))) {
    throw conflictError(`Nema dovoljno sredstava za ${actionLabel}. ${budgetShortageMessage(category)}`, 'insufficient_budget');
  }
}

async function cityCompanies(simulationId, cityId) {
  return (await listDevelopmentCompanies(simulationId)).filter((company) => company.cityId === cityId);
}

async function loadCompanyOrThrow(simulationId, cityId, companyIdValue) {
  const companyId = parsePositiveInteger(companyIdValue, 'ID razvojne kompanije');
  const company = (await cityCompanies(simulationId, cityId)).find((entry) => entry.id === companyId);
  if (!company) throw notFoundError('Razvojna kompanija nije pronađena u ovom gradu.', 'development_company_not_found');
  return company;
}

async function ensureCanOpen(simulationId, city, type) {
  if (!(await listSimulationUniversities(simulationId)).some((university) => university.cityId === city.id)) {
    throw conflictError(`Razvojna kompanija se otvara samo u gradu sa univerzitetom; ${city.name} ga nema.`, 'university_required');
  }
  if (resolveCityOccupation(await findSimulationMap(simulationId), city).isOccupied) {
    throw conflictError(`${city.name} je okupiran, pa se razvojna kompanija ne može otvoriti.`, 'city_occupied');
  }
  if (!isDevelopmentCompanyTypeUnlocked(type, await loadTechnologyLevels(simulationId, city.stateId))) {
    const branch = findTechnologyBranch(type.unlock.branch).label;
    throw conflictError(`${type.label} traži granu ${branch} na nivou ${type.unlock.level}.`, 'development_type_locked');
  }
}

function buildDevelopmentCompany(simulationId, cityId, payload) {
  const type = findDevelopmentCompanyType(payload?.typeKey);
  return runCompanyAction(simulationId, cityId, async (simulation, city) => {
    if (!type) throw conflictError('Nepoznata vrsta razvojne kompanije.', 'unknown_development_type');
    await ensureCanOpen(simulation.id, city, type);
    const count = (await cityCompanies(simulation.id, city.id)).length;
    const usedNames = await listDevelopmentCompanyNames(simulation.id);
    const name = normalizeDevelopmentName(payload, pickDefaultDevelopmentCompanyName(type.key, count, usedNames, city.stateName));
    if (isNameTaken(name, usedNames)) {
      throw conflictError(`Razvojna kompanija sa imenom "${name}" već postoji u simulaciji.`, 'development_name_taken');
    }
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await charge(payerId, resolveDevelopmentCompanyBuildCost(type.key, count), 'otvaranje razvojne kompanije');
    await insertDevelopmentCompany(simulation.id, city.id, {
      typeKey: type.key, name, turnNumber: await findSimulationTurnNumber(simulation.id)
    });
  });
}

async function investDevelopmentCompany(simulationId, cityId, companyId, payload) {
  const points = normalizeDevelopmentXpPoints(payload, MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION);
  return runCompanyAction(simulationId, cityId, async (simulation, city) => {
    const company = await loadCompanyOrThrow(simulation.id, city.id, companyId);
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await charge(payerId, resolveDevelopmentCompanyInvestmentCost(points), 'ulaganje u razvojnu kompaniju');
    await updateDevelopmentCompanyXp(company.id, company.xp + points);
  });
}

async function renameDevelopmentCompany(simulationId, cityId, companyId, payload) {
  const name = normalizeDevelopmentName(payload);
  return runCompanyAction(simulationId, cityId, async (simulation, city) => {
    const company = await loadCompanyOrThrow(simulation.id, city.id, companyId);
    const others = (await listDevelopmentCompanyNames(simulation.id)).filter((entry) => entry !== company.name);
    if (isNameTaken(name, others)) {
      throw conflictError(`Razvojna kompanija sa imenom "${name}" već postoji u simulaciji.`, 'development_name_taken');
    }
    await updateDevelopmentCompanyName(company.id, name);
  });
}

export { buildDevelopmentCompany, investDevelopmentCompany, renameDevelopmentCompany };
