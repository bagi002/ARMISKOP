import { splitIncomeByShares } from '../../../../shared/economy/index.js';
import { MANAGED_MINISTRIES, planMinistry } from '../../../../shared/government/index.js';
import { resolveFactoryKeepPerTurn } from '../../../../shared/government/factoryKeepPolicy.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listSimulationMinistryDirectives } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { buildConfederationKeepForecast } from '../government/confederationKeepForecast.js';
import { buildMinistryInput, loadMinistryContext, resolveMinistryPotKey } from '../government/ministryPlannerInput.js';

const MINISTRY_LABELS = Object.freeze({
  industry: 'Ministarstvo industrije',
  infrastructure: 'Ministarstvo infrastrukture',
  education: 'Ministarstvo obrazovanja'
});

function summarizeMinistryItems(items) {
  const positive = (items ?? []).filter((entry) => Number(entry.amount) > 0);
  return {
    items: positive,
    total: positive.reduce((sum, entry) => sum + Number(entry.amount), 0)
  };
}

// Planirana ulaganja ministara koji vode resor po mandatu (REQ-SW-1396, #878).
// Koristi istu planMinistry računicu kao obračun poteza, sa projektovanom kasom poslije očekivanog priliva.
async function buildMinisterInvestmentForecast({ simulationId, stateId, expectedIncome = 0, simulation = null, turnIncomes = null }) {
  const shares = await loadBudgetShares(stateId);
  const items = [];
  let factoryKeep = null;
  let confederationKeep = null;
  for (const ministry of MANAGED_MINISTRIES) {
    const active = await listSimulationMinistryDirectives(simulationId, ministry);
    const entry = active.find((row) => Number(row.stateId) === Number(stateId));
    if (!entry) continue;
    const context = await loadMinistryContext(simulationId, ministry);
    const input = await buildMinistryInput(ministry, context, stateId);
    // Novac koji fabrike traže svaki potez da zadrže nivo (REQ-SW-1516).
    if (ministry === 'industry') factoryKeep = resolveFactoryKeepPerTurn(input.cities.flatMap((city) => city.factories));
    // U konfederaciji dio plaćaju republike, pa jedan zbir ne kaže šta stvarno fali (REQ-SW-1550).
    if (ministry === 'industry' && simulation && context.confederationMembers.has(Number(stateId))) {
      confederationKeep = await buildConfederationKeepForecast({
        simulation, stateId: Number(stateId), context, directives: active, expectedIncome, shares, turnIncomes
      });
    }
    const potKey = resolveMinistryPotKey(ministry);
    const incoming = Math.max(0, Number(splitIncomeByShares(expectedIncome, shares)[potKey] ?? 0));
    const projectedPot = Math.max(0, Number(input.pot ?? 0) + incoming);
    const plan = planMinistry(ministry, { ...input, pot: projectedPot }, entry.directive);
    const amount = Math.max(0, Number(plan?.spent) || 0);
    if (amount > 0) {
      items.push({
        key: ministry,
        label: MINISTRY_LABELS[ministry] ?? ministry,
        amount,
        detail: 'Planirano ulaganje po aktivnoj smjernici mandata',
        isEstimate: true
      });
    }
  }
  return { ...summarizeMinistryItems(items), factoryKeep, confederationKeep };
}

export { MINISTRY_LABELS, buildMinisterInvestmentForecast, summarizeMinistryItems };
