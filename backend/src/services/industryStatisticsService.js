import { COMPANY_CATEGORIES } from '../companies/companyConstants.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { buildCompanySeries } from '../models/industryCompanySeriesModel.js';
import { buildMarketSeries } from '../models/industryMarketSeriesModel.js';
import { indexEventTotals } from '../models/industrySeriesShared.js';
import { findSimulationEconomyHeader } from '../repositories/simulationEconomyReadRepository.js';
import {
  listCompanyTurnStats,
  listCompletedTurns,
  listEventTotals,
  listIndustryCompanies,
  listLedgerTotals,
  listMarketTurnStats
} from '../repositories/simulationIndustryStatisticsRepository.js';
import { findSimulationTurn } from '../repositories/simulationStatisticsRepository.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';
import { notFoundError } from './warErrors.js';

// Statistika marketa i kompanija po zavrsenim potezima (REQ-SW-182); trenutni potez se ne prikazuje.
async function getIndustryStatisticsRecord(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  const currentTurn = (await findSimulationTurn(simulationId))?.turnNumber ?? 0;
  const companies = await listIndustryCompanies(simulationId);
  const categories = COMPANY_CATEGORIES.map((key) => ({ key, label: armyCategoryLabelByValue[key] ?? key }));
  const firstTurn = companies.length > 0 ? Math.min(...companies.map((company) => Number(company.seeded_turn ?? 0))) : currentTurn;
  const turns = companies.length === 0 ? [] : (await listCompletedTurns(simulationId, currentTurn))
    .map((row) => ({ turnNumber: Number(row.turn_number), year: Number(row.year), month: Number(row.month) }))
    .filter((turn) => turn.turnNumber >= firstTurn);

  const eventIndex = indexEventTotals(await listEventTotals(simulationId, currentTurn));
  const input = { turns, categories, companies, eventIndex };
  return {
    simulation,
    turns,
    categories,
    market: { categories: buildMarketSeries({ ...input, marketStats: await listMarketTurnStats(simulationId, currentTurn) }) },
    companies: buildCompanySeries({
      ...input,
      companyStats: await listCompanyTurnStats(simulationId, currentTurn),
      ledgerRows: await listLedgerTotals(simulationId, currentTurn)
    })
  };
}

export { getIndustryStatisticsRecord };
