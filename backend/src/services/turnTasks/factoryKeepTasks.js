import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import { listUnkeptFactories } from '../../../../shared/government/factoryKeepPolicy.js';
import { isCityEligible, resolveMinisterBudget } from '../../../../shared/government/ministryDirectiveCore.js';
import { TASK_URGENCY, countLabel, formatMoney } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { findSimulationEconomyHeader } from '../../repositories/simulationEconomyReadRepository.js';
import { listSimulationMinistryDirectives } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';
import { projectMinistryInput } from '../government/ministryPotForecast.js';

// Fabrike koje gube nivo jer kasa Industrija nema novca (REQ-SW-1516). Ministar ih samo navede u svom izvještaju,
// pa igrač bez ove stavke sazna tek kad padnu prihod i zaposlenost.
const POT = 'industry';
const keepsLevels = (directive) => directive.goals.some((goal) => goal.key === 'keep_level' && goal.enabled);

async function loadMinister(simulation, context, { stateId, directive }) {
  const input = await projectMinistryInput(simulation, stateId, POT, await buildMinistryInput(POT, context, stateId));
  const cities = input.cities.filter((city) => isCityEligible(city, directive));
  return { money: resolveMinisterBudget(directive, input.pot), factories: cities.flatMap((city) => city.factories) };
}

// Ono što federacija ne stigne, čuvaju ministri članica iz svojih kasa; igraču se javlja samo ostatak.
async function listUnkept(simulation, context, ministers, stateId) {
  const own = await loadMinister(simulation, context, ministers.get(stateId));
  let unkept = listUnkeptFactories(own.factories, own.money);
  for (const memberId of context.confederationMembers.get(stateId) ?? []) {
    const entry = ministers.get(Number(memberId));
    if (!unkept.length) break;
    if (!entry) continue;
    const member = await loadMinister(simulation, context, entry);
    const memberIds = new Set(member.factories.map((factory) => factory.id));
    unkept = [
      ...unkept.filter(({ factory }) => !memberIds.has(factory.id)),
      ...listUnkeptFactories(unkept.map(({ factory }) => factory).filter((factory) => memberIds.has(factory.id)), member.money)
    ];
  }
  return unkept;
}

async function factoryKeepTasks({ simulationId, states }) {
  const directives = await listSimulationMinistryDirectives(simulationId, POT);
  const ministers = new Map(directives.filter((entry) => keepsLevels(entry.directive)).map((entry) => [Number(entry.stateId), entry]));
  const led = states.filter((state) => ministers.has(Number(state.id)));
  if (!led.length) return [];
  const simulation = await findSimulationEconomyHeader(simulationId);
  const context = await loadMinistryContext(simulationId, POT);
  const tasks = [];
  for (const state of led) {
    const unkept = await listUnkept(simulation, context, ministers, Number(state.id));
    if (!unkept.length) continue;
    const sum = (field) => unkept.reduce((total, entry) => total + entry[field], 0);
    tasks.push({
      key: `factory_keep:${state.id}`, source: 'factory_keep', urgency: TASK_URGENCY.WAITING, deadlineTurn: null, stateId: state.id,
      title: `${countLabel(unkept.length, ['fabrika gubi', 'fabrike gube', 'fabrika gubi'])} nivo: kasa ${resolveBudgetLabel(POT)} nema novca`,
      detail: `Za čuvanje fali ${formatMoney(sum('cost'))} · ugroženo radnih mjesta: ${Math.round(sum('jobs')).toLocaleString('sr-RS')}`,
      target: { type: 'budgets', id: state.id, pot: POT }
    });
  }
  return tasks;
}

export { factoryKeepTasks };
