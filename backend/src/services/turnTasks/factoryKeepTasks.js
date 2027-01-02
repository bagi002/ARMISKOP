import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import { listUnkeptFactories } from '../../../../shared/government/factoryKeepPolicy.js';
import { isCityEligible, resolveMinisterBudget } from '../../../../shared/government/ministryDirectiveCore.js';
import { TASK_URGENCY, countLabel, formatMoney } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { findSimulationEconomyHeader } from '../../repositories/simulationEconomyReadRepository.js';
import { listSimulationMinistryDirectives } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { buildConfederationKeepForecast, keepsLevels } from '../government/confederationKeepForecast.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';
import { projectMinistryInput } from '../government/ministryPotForecast.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';

// Fabrike koje gube nivo jer kasa Industrija nema novca (REQ-SW-1516). Ministar ih samo navede u svom izvještaju,
// pa igrač bez ove stavke sazna tek kad padnu prihod i zaposlenost.
const POT = 'industry';
const totalOf = (entries, field) => entries.reduce((total, entry) => total + entry[field], 0);

async function describeStateKeep(simulation, context, { stateId, directive }, turnIncomes) {
  const input = await projectMinistryInput(simulation, stateId, POT, await buildMinistryInput(POT, context, stateId), turnIncomes);
  const factories = input.cities.filter((city) => isCityEligible(city, directive)).flatMap((city) => city.factories);
  const unkept = listUnkeptFactories(factories, resolveMinisterBudget(directive, input.pot));
  return {
    count: unkept.length, jobs: totalOf(unkept, 'jobs'), reason: `kasa ${resolveBudgetLabel(POT)} nema novca`,
    money: `Za čuvanje fali ${formatMoney(totalOf(unkept, 'cost'))}`
  };
}

// Ono što konfederacija ne stigne, čuvaju ministri članica iz svojih kasa. Račun i iznosi su isti kao na kartici kase (REQ-SW-1551).
async function describeConfederationKeep(simulation, context, stateId, directives, turnIncomes) {
  const { expectedIncome } = await loadStateBudgetForecast(simulation, stateId, turnIncomes);
  const keep = await buildConfederationKeepForecast({
    simulation, stateId, context, directives, expectedIncome, shares: await loadBudgetShares(stateId), turnIncomes
  });
  return {
    count: keep.missingFactories, jobs: keep.missingJobs, reason: 'konfederacija i republike ne pokrivaju čuvanje',
    money: `Konfederacija plaća ${formatMoney(keep.federal)} · republike ${keep.members > 0 ? `oko ${formatMoney(keep.members)}` : 'ništa'} · fali ${formatMoney(keep.missing)}`
  };
}

async function factoryKeepTasks({ simulationId, states }) {
  const directives = await listSimulationMinistryDirectives(simulationId, POT);
  const ministers = new Map(directives.filter((entry) => keepsLevels(entry.directive)).map((entry) => [Number(entry.stateId), entry]));
  const led = states.filter((state) => ministers.has(Number(state.id)));
  if (!led.length) return [];
  const simulation = await findSimulationEconomyHeader(simulationId);
  const context = await loadMinistryContext(simulationId, POT);
  const turnIncomes = await loadStateTurnIncomes(simulationId);
  const tasks = [];
  for (const state of led) {
    const stateId = Number(state.id);
    const keep = context.confederationMembers.has(stateId)
      ? await describeConfederationKeep(simulation, context, stateId, directives, turnIncomes)
      : await describeStateKeep(simulation, context, ministers.get(stateId), turnIncomes);
    if (!keep.count) continue;
    tasks.push({
      key: `factory_keep:${state.id}`, source: 'factory_keep', urgency: TASK_URGENCY.WAITING, deadlineTurn: null, stateId: state.id,
      title: `${countLabel(keep.count, ['fabrika gubi', 'fabrike gube', 'fabrika gubi'])} nivo: ${keep.reason}`,
      detail: `${keep.money} · ugroženo radnih mjesta: ${Math.round(keep.jobs).toLocaleString('sr-RS')}`,
      target: { type: 'budgets', id: state.id, pot: POT }
    });
  }
  return tasks;
}

export { factoryKeepTasks };
