import { resolveUniversityUpkeep } from '../../../../shared/education/index.js';
import { STATE_EXPENSE, resolveStateExpenseLabel } from '../../../../shared/economy/stateExpensePolicy.js';
import { resolveTributeAmount } from '../../../../shared/peace/peaceClauseCatalog.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { estimateStateArmyUpkeep, estimateStateSoldierSalaries } from '../../repositories/simulationArmyReadinessTurnRepository.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { sumDueProcurementInstallments } from '../../repositories/simulationStateFinanceReadRepository.js';
import { buildUnComplianceBoard } from '../../repositories/simulationUnComplianceRepository.js';
import { listActiveUnMembershipRows } from '../../repositories/simulationUnSharedRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { bonusFactor, scaleByBonus } from '../../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { resolveScienceEquipmentCost } from '../../../../shared/science/index.js';
import { listCenterEngineers } from '../../repositories/science/researcherRepository.js';
import { listSimulationScienceCenters } from '../../repositories/science/scienceCenterRepository.js';

async function estimateUniversityUpkeep(simulationId, stateId) {
  const universities = (await listSimulationUniversities(simulationId)).filter((university) => university.upkeepStateId === stateId);
  if (universities.length === 0) return 0;
  const map = await findSimulationMap(simulationId);
  const cityById = new Map((await listSimulationCities(simulationId)).map((city) => [city.id, city]));
  return universities
    .filter((university) => cityById.has(university.cityId) && !isCityOccupied(map, cityById.get(university.cityId)))
    .reduce((sum, university) => sum + resolveUniversityUpkeep(university.level), 0);
}

async function estimateScienceEquipment(simulationId, stateId) {
  const centers = (await listSimulationScienceCenters(simulationId)).filter((center) => center.upkeepStateId === stateId);
  if (centers.length === 0) return 0;
  const map = await findSimulationMap(simulationId);
  const cityById = new Map((await listSimulationCities(simulationId)).map((city) => [city.id, city]));
  const working = new Set(centers.filter((center) => !isCityOccupied(map, cityById.get(center.cityId))).map((center) => center.id));
  return resolveScienceEquipmentCost((await listCenterEngineers(simulationId)).filter((entry) => working.has(entry.workplaceId)).length);
}

// Stanje drzave u UN: clanstvo, procenat takse, procena takse i kazne za sledeci obracun.
async function buildStateUnStatus(simulationId, stateId, incomes) {
  const memberRow = (await listActiveUnMembershipRows(simulationId)).find((row) => Number(row.state_id) === stateId);
  if (!memberRow) return { isMember: false, taxPercent: 0, estimatedTax: 0, estimatedFine: 0, violationCount: 0 };
  const [compliance] = await buildUnComplianceBoard(simulationId, [memberRow], incomes);
  const estimatedTax = Number(compliance?.estimatedTaxAmount ?? 0);
  const budgetAfterTax = Number(compliance?.budget ?? 0) - estimatedTax;
  const fine = Number(compliance?.budgetFine ?? 0);
  return {
    isMember: true,
    taxPercent: Number(compliance?.unTaxPercent ?? 0),
    estimatedTax,
    estimatedFine: budgetAfterTax > 0 && fine > 0 ? Math.min(budgetAfterTax, fine) : 0,
    violationCount: Number(compliance?.violationCount ?? 0)
  };
}

function item(key, amount, detail, isEstimate = false) {
  return { key, label: resolveStateExpenseLabel(key), amount, detail, isEstimate };
}

function sumNextInstallments(debts) {
  return debts.filter((debt) => debt.status === 'active').reduce((sum, debt) => sum + debt.nextInstallment, 0);
}

// Sta drzava placa pri sledecem obracunu poteza i na pocetku sledeceg poteza (REQ-SW-264).
// Iznosi vezani za bruto prihod (taksa, danak, doprinos) su procena na trenutnom stanju.
async function buildStateObligationForecast({ simulation, stateId, turnIncomes, debts, unStatus }) {
  const grossIncome = turnIncomes.incomes.get(stateId)?.grossIncome ?? 0;
  const tributes = (await listActiveObligations(simulation.id, 'income_tribute'))
    .filter((row) => Number(row.first_state_id) === stateId);
  const confederation = turnIncomes.contributions.filter((entry) => entry.memberStateId === stateId);
  const procurement = await sumDueProcurementInstallments(stateId, simulation.turnNumber + 1);
  const bonuses = await loadStateGovernmentBonuses(stateId);
  const peaceFactor = bonusFactor(bonuses, 'peacePayments');
  const upkeep = scaleByBonus(await estimateUniversityUpkeep(simulation.id, stateId), bonuses, 'universityUpkeep');
  const armyUpkeep = await estimateStateArmyUpkeep(simulation.id, stateId);
  const soldierSalary = await estimateStateSoldierSalaries(simulation.id, stateId);
  const items = [
    item(STATE_EXPENSE.ARMY_UPKEEP, armyUpkeep, 'aktivno naoružanje, rezerva (5x manje) i rezervni sastav (3x manje)'),
    item(STATE_EXPENSE.SOLDIER_SALARY, soldierSalary, '2 EUR po vojniku, rezervni sastav 20%'),
    item(STATE_EXPENSE.IMF_LOAN_REPAYMENT, sumNextInstallments(debts.imf), 'rata aktivnih MMF kredita'),
    item(STATE_EXPENSE.STATE_CREDIT_REPAYMENT, sumNextInstallments(debts.creditsTaken), 'rata kredita od drugih država'),
    item(STATE_EXPENSE.WAR_REPARATIONS, sumNextInstallments(debts.reparationsOwed) * peaceFactor, 'rata ratnih reparacija'),
    item(STATE_EXPENSE.UN_TAX, unStatus.estimatedTax, `${unStatus.taxPercent}% bruto prihoda`, true),
    item(STATE_EXPENSE.UN_FINE, unStatus.estimatedFine, 'kazna zbog kršenja rezolucija', true),
    item(
      STATE_EXPENSE.PEACE_TRIBUTE,
      tributes.reduce((sum, row) => sum + resolveTributeAmount(grossIncome, row.percent), 0) * peaceFactor,
      'procenat bruto prihoda po mirovnom sporazumu',
      true
    ),
    item(
      STATE_EXPENSE.CONFEDERATION_CONTRIBUTION,
      confederation.reduce((sum, entry) => sum + entry.amount, 0),
      'procenat bruto prihoda konfederaciji',
      true
    ),
    item(STATE_EXPENSE.UNIVERSITY_UPKEEP, upkeep, 'univerziteti koji rade'),
    item(STATE_EXPENSE.SCIENCE_EQUIPMENT, await estimateScienceEquipment(simulation.id, stateId), '300 EUR po istraživaču u naučnim centrima'),
    item(STATE_EXPENSE.WEAPON_PROCUREMENT, procurement.amount, `dospele rate ugovora (${procurement.contractCount})`)
  ].filter((entry) => entry.amount > 0);
  return { items, total: items.reduce((sum, entry) => sum + entry.amount, 0) };
}

export { buildStateObligationForecast, buildStateUnStatus };
