import { splitConfederationFactoryKeep } from '../../../../shared/government/confederationFactoryKeep.js';
import { isCityEligible, resolveMinisterBudget } from '../../../../shared/government/ministryDirectiveCore.js';
import { listConfederationMemberRows } from '../../repositories/confederation/confederationMemberAdminRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { buildMinistryInput } from './ministryPlannerInput.js';
import { projectMinistryInput } from './ministryPotForecast.js';

// Procjena za sljedeći potez ko čuva nivoe fabrika u konfederaciji (REQ-SW-1550); isti račun koriste kartica kase i „Za ovaj potez“.
const POT = 'industry';
const SHARE_STEPS = Array.from({ length: 101 }, (_, percent) => percent);

const keepsLevels = (directive) => Boolean(directive?.goals.some((goal) => goal.key === 'keep_level' && goal.enabled));

const withDirective = (input, directive) => input.cities.flatMap((city) => city.factories.map((factory) => ({
  ...factory, isPriority: Boolean(directive?.priorityCityIds.includes(city.id)), isEligible: Boolean(directive) && isCityEligible(city, directive)
})));

async function loadMember({ simulation, context, turnIncomes }, { stateId, name }, directive) {
  const plain = await buildMinistryInput(POT, context, stateId);
  const keeps = keepsLevels(directive);
  const money = keeps ? resolveMinisterBudget(directive, (await projectMinistryInput(simulation, stateId, POT, plain, turnIncomes)).pot) : 0;
  return { stateId, name, keeps, money, factories: withDirective(plain, directive) };
}

// shares su udjeli kasa konfederacije. byShare[p] važi kad Industrija dobije p % priliva, pa ekran ima iznose i za nacrt raspodjele.
async function buildConfederationKeepForecast({ simulation, stateId, context, directives, expectedIncome, shares, turnIncomes }) {
  const directiveOf = (id) => directives.find((entry) => Number(entry.stateId) === Number(id))?.directive ?? null;
  const directive = directiveOf(stateId);
  const input = await buildMinistryInput(POT, context, stateId);
  const factories = withDirective(input, directive).filter((factory) => factory.isEligible);
  const members = [];
  for (const row of await listConfederationMemberRows(simulation.id, stateId)) {
    members.push(await loadMember({ simulation, context, turnIncomes }, row, directiveOf(row.stateId)));
  }
  // Grad koji drži sama konfederacija nema članicu koja bi platila ostatak.
  const ownIds = new Set(input.cities.filter((city) => city.stateId === stateId).flatMap((city) => city.factories.map((factory) => factory.id)));
  if (ownIds.size) members.push({ stateId, name: null, keeps: false, money: 0, factories: factories.filter((factory) => ownIds.has(factory.id)) });

  const balances = await loadPotBalances(stateId);
  const potAt = (percent) => (balances ? Math.max(0, balances[POT] + (expectedIncome * percent) / 100) : 0);
  const keeps = keepsLevels(directive);
  const splitAt = (percent) => splitConfederationFactoryKeep({
    federation: { keeps, factories, money: resolveMinisterBudget(directive, potAt(percent)) }, members
  });
  const passive = members.filter((member) => member.name && !member.keeps && member.factories.length);
  return { keeps, ...splitAt(shares?.[POT] ?? 0), byShare: SHARE_STEPS.map(splitAt), passiveMembers: passive.map(({ name }) => name) };
}

export { buildConfederationKeepForecast, keepsLevels };
