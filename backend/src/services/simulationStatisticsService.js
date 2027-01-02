import { resolveGdpPerCapita } from '../../../shared/economy/index.js';
import { combatCategories } from '../combat/combatCategories.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { parseCategoryStats } from '../models/simulationStatisticsModel.js';
import { groupNationalityTurnRows, listSeriesNationalities } from '../models/simulationNationalityStatisticsModel.js';
import { loadConfederationOfMembers } from '../repositories/confederationMembershipRepository.js';
import { loadStateNationalityMap } from '../repositories/nationality/nationalityCatalogRepository.js';
import { loadHiddenExileIds } from '../repositories/exile/exileVisibilityRepository.js';
import { listStateNationalityTurnStats } from '../repositories/simulationNationalityStatisticsRepository.js';
import { findSimulationEconomyHeader } from '../repositories/simulationEconomyReadRepository.js';
import {
  findSimulationTurn,
  listArmyTurnStats,
  listStateTurnStats
} from '../repositories/simulationStatisticsRepository.js';
import { EMPTY_POINT as NO_MILITARY_SPENDING } from '../models/militarySpendingSeriesModel.js';
import { loadMilitarySpendingByTurn } from './militarySpendingStatisticsService.js';
import { findExpenseLedgerSinceTurn } from '../repositories/simulationStateExpenseRepository.js';
import { loadStateTurnCategoryTotals, loadStateTurnExpenseTotals } from '../repositories/simulationStatisticsExtrasRepository.js';
import { findIncomeLedgerSinceTurn } from '../repositories/simulationStateIncomeLedgerRepository.js';
import { loadStatisticsEvents } from './statisticsEventsService.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';
import { notFoundError } from './warErrors.js';

function groupSeries(rows, keyOf, createEntry, mapPoint) {
  const byKey = new Map();
  rows.forEach((row) => {
    const key = keyOf(row);
    if (!byKey.has(key)) byKey.set(key, { ...createEntry(row), series: [] });
    byKey.get(key).series.push(mapPoint(row));
  });
  return [...byKey.values()];
}

const nullableNumber = (value) => (value === null || value === undefined ? null : Number(value));

// Prihod razvojnih kompanija i trošak naučnih centara po potezu (REQ-SW-1746); prije evidencije nema vrijednosti.
async function loadResearchLedgers(simulationId, currentTurn, expenseSince) {
  const incomeSince = await findIncomeLedgerSinceTurn(simulationId);
  const income = await loadStateTurnCategoryTotals(simulationId, 'simulation_state_turn_incomes', ['development_company_income'], currentTurn);
  const science = await loadStateTurnCategoryTotals(simulationId, 'simulation_state_turn_expenses',
    ['science_center_investment', 'science_equipment'], currentTurn);
  return (key, turn) => ({
    developmentIncome: turn >= incomeSince ? income.get(key) ?? 0 : null,
    scienceSpending: turn >= expenseSince ? science.get(key) ?? 0 : null
  });
}

// Dodatni pokazatelji (REQ-SW-510); rashod i saldo samo za poteze od pocetka knjige rashoda.
function mapStateExtras(row, income, expenseTotals, ledgerSince) {
  const turn = Number(row.turn_number);
  const expenses = turn >= ledgerSince ? expenseTotals.get(`${Number(row.state_id)}:${turn}`) ?? 0 : null;
  return {
    unemploymentPercent: nullableNumber(row.unemployment_percent),
    factoryCount: nullableNumber(row.factory_count),
    universityCount: nullableNumber(row.university_count),
    infrastructureAvg: nullableNumber(row.infrastructure_avg),
    soldiers: nullableNumber(row.soldiers),
    developmentCompanyCount: nullableNumber(row.development_company_count),
    scienceCenterCount: nullableNumber(row.science_center_count),
    engineerCount: nullableNumber(row.engineer_count),
    expenses,
    balance: expenses === null || income === null ? null : income - expenses
  };
}

function collectTurns(rows) {
  const turns = new Map();
  rows.forEach((row) => {
    const turnNumber = Number(row.turn_number);
    if (!turns.has(turnNumber)) turns.set(turnNumber, { turnNumber, year: Number(row.year), month: Number(row.month) });
  });
  return [...turns.values()].sort((left, right) => left.turnNumber - right.turnNumber);
}

// Istorija drzava (teritorija, stanovnistvo, budzet, prihod poteza, BDP po stanovniku, poeni) i vojski (poeni po kategorijama) po zavrsenim
// potezima; trenutni (nezavrseni) potez se ne prikazuje. Vlade u egzilu koje igrac ne vidi (REQ-SW-1141) se
// izostavljaju iz drzava, vojski i nacionalnosti. Izdvajanja za vojsku (12 mjeseci, REQ-SW-1294) su pokazatelji drzave.
// Događaji su oznake na grafikonu, a confederationId odvaja svoju konfederaciju od suparnika (REQ-SW-1459).
async function getSimulationStatisticsRecord(simulationIdValue, viewer = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) throw notFoundError('Simulacija nije pronađena.', 'simulation_not_found');
  const turn = await findSimulationTurn(simulationId);
  const currentTurn = turn?.turnNumber ?? 0;

  const hidden = await loadHiddenExileIds(simulationId, viewer.playerId ?? null);
  const visible = (row) => !hidden.has(Number(row.state_id));
  const stateRows = (await listStateTurnStats(simulationId, currentTurn)).filter(visible);
  const armyRows = (await listArmyTurnStats(simulationId, currentTurn)).filter(visible);
  const nationalityRows = (await listStateNationalityTurnStats(simulationId, currentTurn)).filter(visible);
  const nationalitiesByState = groupNationalityTurnRows(nationalityRows);
  const confederationOf = await loadConfederationOfMembers(simulationId);
  const titular = await loadStateNationalityMap(simulationId);
  const expenseTotals = await loadStateTurnExpenseTotals(simulationId, currentTurn);
  const ledgerSince = await findExpenseLedgerSinceTurn(simulationId);
  const researchLedgers = await loadResearchLedgers(simulationId, currentTurn, ledgerSince);
  const militarySpending = await loadMilitarySpendingByTurn(simulationId, currentTurn, stateRows, ledgerSince);
  return {
    simulation,
    events: await loadStatisticsEvents(simulationId, { currentTurn, isVisible: (id) => !hidden.has(id) }),
    turns: collectTurns([...stateRows, ...armyRows]),
    categories: combatCategories.map((key) => ({ key, label: armyCategoryLabelByValue[key] ?? key })),
    nationalities: listSeriesNationalities(nationalityRows),
    states: groupSeries(
      stateRows,
      (row) => Number(row.state_id),
      (row) => ({ id: Number(row.state_id), name: row.state_name, color: row.state_color, isConfederation: Number(row.is_confederation) === 1, confederationId: confederationOf.get(Number(row.state_id)) ?? null, nationalityId: titular.get(Number(row.state_id)) ?? null }),
      (row) => {
        const income = row.income === null || row.income === undefined ? null : Number(row.income);
        return {
          turnNumber: Number(row.turn_number),
          territory: Number(row.territory),
          population: Number(row.population),
          budget: Number(row.budget),
          income,
          gdpPerCapita: resolveGdpPerCapita(row.gdp, row.population),
          knowledgeIndex: row.knowledge_index === null || row.knowledge_index === undefined ? null : Number(row.knowledge_index),
          armyPoints: Number(row.army_points),
          technologyLevels: nullableNumber(row.technology_levels),
          ...researchLedgers(`${Number(row.state_id)}:${Number(row.turn_number)}`, Number(row.turn_number)),
          ...mapStateExtras(row, income, expenseTotals, ledgerSince),
          ...(militarySpending.get(`${Number(row.state_id)}:${Number(row.turn_number)}`) ?? NO_MILITARY_SPENDING),
          categories: parseCategoryStats(row.category_stats),
          nationalities: nationalitiesByState.get(Number(row.state_id))?.get(Number(row.turn_number)) ?? null
        };
      }
    ),
    armies: groupSeries(
      armyRows,
      (row) => Number(row.army_id),
      (row) => ({ id: Number(row.army_id), name: row.army_name, stateId: Number(row.state_id), stateName: row.state_name, stateColor: row.state_color }),
      (row) => ({ turnNumber: Number(row.turn_number), points: Number(row.points), categories: parseCategoryStats(row.category_stats) })
    )
  };
}

export { getSimulationStatisticsRecord };
