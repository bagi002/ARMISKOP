import { describeTrend, describeTrigger, describeValue } from '../../../../../shared/government/index.js';
import { listInvestmentReviews } from '../../../repositories/premier/investmentReviewRepository.js';
import { loadEconomySimulation } from '../../simulationEconomyService.js';
import { loadStateOrThrow } from '../../simulationStateEconomyService.js';

// Godišnji izvještaj vlade o ulaganjima (REQ-SW-1668): sadašnja vrijednost, kretanje i upozorenje običnim riječima.
function presentWarning(entry) {
  if (!entry.warning) return null;
  return {
    messages: entry.warning.triggers.map((key) => describeTrigger(key, entry)),
    reasons: entry.warning.reasons
  };
}

async function getAnnualReportRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  const history = await listInvestmentReviews(state.id);
  const latest = history.at(-1) ?? null;
  return {
    years: history.map(({ year, value }) => ({ year, value })),
    latest: latest ? {
      year: latest.year,
      value: latest.value,
      summary: describeValue(latest.value),
      trend: describeTrend(history.map((entry) => entry.value)),
      warning: presentWarning(latest)
    } : null
  };
}

export { getAnnualReportRecord };
