import {
  STATE_EXPENSE, resolveFactoryBuildCost, resolveFactoryInvestmentCost, resolveFactoryLevelThreshold
} from '../../../../shared/economy/index.js';
import { resolveGovernmentCostFactors } from '../../../../shared/government/index.js';
import { resolveCityEconomy } from '../../models/simulationCityEconomyModel.js';
import { groupFactoriesByCity } from '../../models/simulationCityModel.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listConfederationMemberRows } from '../../repositories/confederation/confederationMemberAdminRepository.js';
import { findConfederationOfState } from '../../repositories/confederationMembershipRepository.js';
import { loadCityEconomyContext } from '../../repositories/simulationCityEconomyContextRepository.js';
import { listSimulationCities, listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { hasBudgetFor } from '../../repositories/simulationStateBudgetPotRepository.js';

const MAX_SUGGESTIONS = 3;
const NEW_FACTORY = Object.freeze({ level: 1, xp: 0, engineers: [], engineerEffects: {} });

// Koliki dio novog prihoda gradova ostaje u kasi: konfederaciji doprinos članice, a republici sve osim doprinosa.
async function loadKeptShares(simulationId, state) {
  if (state.isConfederation) {
    const members = await listConfederationMemberRows(simulationId, state.id);
    return new Map(members.map((member) => [member.stateId, member.contributionPercent / 100]));
  }
  const confederation = await findConfederationOfState(simulationId, state.id);
  const members = confederation ? await listConfederationMemberRows(simulationId, confederation.id) : [];
  const percent = members.find((member) => member.stateId === state.id)?.contributionPercent ?? 0;
  return new Map([[state.id, 1 - percent / 100]]);
}

const isBetter = (next, best) => !best || next.gain > best.gain + 1e-6 || (Math.abs(next.gain - best.gain) <= 1e-6 && next.cost < best.cost);

// Najbolja nova fabrika i najbolje podizanje nivoa: razlika prihoda grada po istom računu kao u obračunu.
async function listFactoryOptions(simulationId, state) {
  const shares = await loadKeptShares(simulationId, state);
  const context = await loadCityEconomyContext(simulationId);
  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const xpFactor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(state.id)).factoryXp;
  const best = { build: null, upgrade: null };
  const options = [];
  for (const city of await listSimulationCities(simulationId)) {
    const share = shares.get(city.stateId);
    if (!(share > 0) || isCityOccupied(context.map, city)) continue;
    const factories = factoriesByCity.get(city.id) ?? [];
    const incomeOf = (list) => {
      const { income } = resolveCityEconomy(city, list, context);
      return income.taxIncome + income.factoryIncome + income.developmentIncome;
    };
    const before = incomeOf(factories);
    const gainOf = (list) => (incomeOf(list) - before) * share;
    const place = { cityId: city.id, cityName: city.name, stateId: city.stateId };
    options.push({ kind: 'build', ...place, gain: gainOf([...factories, NEW_FACTORY]), cost: resolveFactoryBuildCost(factories.length) * context.technologyEffects(city.stateId).constructionCostFactor });
    factories.forEach((factory) => options.push({
      kind: 'upgrade', ...place, factoryName: factory.name, level: factory.level + 1,
      gain: gainOf(factories.map((entry) => (entry === factory ? { ...entry, level: entry.level + 1 } : entry))),
      cost: resolveFactoryInvestmentCost(Math.ceil(resolveFactoryLevelThreshold(factory.level + 1) - factory.xp), factory.engineerEffects?.development ?? 0) * xpFactor
    }));
  }
  for (const option of options) {
    if (option.gain < 1 || !isBetter(option, best[option.kind])) continue;
    if (await hasBudgetFor(state.id, STATE_EXPENSE.FACTORY_INVESTMENT, option.cost)) best[option.kind] = option;
  }
  return [best.build, best.upgrade].filter(Boolean);
}

// Prijevremena otplata nema popust, pa dobitak nije kamata nego rata koja se više ne plaća.
async function findRepayment(state, debts) {
  let best = null;
  for (const debt of [...debts.imf, ...debts.creditsTaken]) {
    if (debt.status !== 'active' || !(debt.nextInstallment > 0) || debt.remainingInstallments < 2) continue;
    const option = {
      kind: 'repay', debtKind: debt.kind, debtId: debt.id, lenderName: debt.lenderName ?? debt.counterpartName, interestPercent: debt.interestPercent,
      gain: debt.nextInstallment, turns: debt.remainingInstallments, cost: debt.remainingAmount
    };
    const category = debt.kind === 'imf' ? STATE_EXPENSE.IMF_LOAN_REPAYMENT : STATE_EXPENSE.STATE_CREDIT_REPAYMENT;
    if (isBetter(option, best) && await hasBudgetFor(state.id, category, option.cost)) best = option;
  }
  return best;
}

// Do tri poteza koje država može odmah platiti, od najvećeg dobitka po potezu (REQ-SW-1449).
async function buildEconomySuggestions(simulationId, state, debts) {
  const repayment = await findRepayment(state, debts);
  return [...await listFactoryOptions(simulationId, state), ...(repayment ? [repayment] : [])]
    .sort((left, right) => right.gain - left.gain).slice(0, MAX_SUGGESTIONS);
}

export { buildEconomySuggestions };
