import {
  STATE_INCOME,
  resolveRegularIncomeAmounts,
  resolveStateIncomeLabel
} from '../../../../shared/economy/stateIncomePolicy.js';
import { resolveTributeAmount } from '../../../../shared/peace/peaceClauseCatalog.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { bonusFactor } from '../../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';

const REGULAR_DETAILS = Object.freeze({
  [STATE_INCOME.TERRITORY_INCOME]: 'po km² teritorije',
  [STATE_INCOME.CITY_TAX]: 'porez stanovništva gradova',
  [STATE_INCOME.FACTORY_PROFIT]: 'profit državnih fabrika',
  [STATE_INCOME.DEVELOPMENT_COMPANY_INCOME]: 'prihod razvojnih kompanija',
  [STATE_INCOME.DIASPORA_TAX]: 'naša nacionalnost u drugim državama',
  [STATE_INCOME.CONFEDERATION_CONTRIBUTION]: 'doprinosi članica'
});

function item(key, amount, detail, isEstimate) {
  return { key, label: resolveStateIncomeLabel(key), amount, detail, isEstimate };
}

function sumNextInstallments(debts) {
  return debts.filter((debt) => debt.status === 'active').reduce((sum, debt) => sum + debt.nextInstallment, 0);
}

function countActive(debts) {
  return debts.filter((debt) => debt.status === 'active').length;
}

// Sta drzava dobija pri sledecem obracunu poteza: redovni prihodi na trenutnom stanju,
// rate kredita koje su joj duzne druge drzave, reparacije i danak iz mira.
async function buildStateIncomeForecast({ simulation, stateId, turnIncomes, debts }) {
  const regular = resolveRegularIncomeAmounts(turnIncomes.incomes.get(stateId) ?? null);
  const tributes = (await listActiveObligations(simulation.id, 'income_tribute'))
    .filter((row) => Number(row.second_state_id) === stateId);
  // Mirotvorac u vladi platioca umanjuje ono sto stize (REQ-SW-308).
  const governmentBonuses = await loadSimulationGovernmentBonuses(simulation.id);
  const peaceFactor = (payerId) => bonusFactor(bonusesOf(governmentBonuses, payerId), 'peacePayments');
  const tributeAmount = tributes.reduce((sum, row) => {
    const payerIncome = turnIncomes.incomes.get(Number(row.first_state_id))?.grossIncome ?? 0;
    return sum + resolveTributeAmount(payerIncome, row.percent) * peaceFactor(row.first_state_id);
  }, 0);
  const reparationAmount = debts.reparationsReceived
    .filter((debt) => debt.status === 'active')
    .reduce((sum, debt) => sum + debt.nextInstallment * peaceFactor(debt.debtorStateId), 0);
  const items = [
    ...Object.entries(regular).map(([key, amount]) => item(key, amount, REGULAR_DETAILS[key] ?? '', true)),
    item(
      STATE_INCOME.STATE_CREDIT_REPAYMENT,
      sumNextInstallments(debts.creditsGiven),
      `rate datih kredita (${countActive(debts.creditsGiven)})`,
      false
    ),
    item(STATE_INCOME.WAR_REPARATIONS, reparationAmount, 'rata reparacija koje nam plaćaju', false),
    item(STATE_INCOME.PEACE_TRIBUTE, tributeAmount, 'procenat prihoda države koja plaća danak', true)
  ].filter((entry) => entry.amount > 0).sort((left, right) => right.amount - left.amount);
  return { items, total: items.reduce((sum, entry) => sum + entry.amount, 0) };
}

function toAmounts(items, excludedKeys = []) {
  return Object.fromEntries(items.filter((entry) => !excludedKeys.includes(entry.key)).map((entry) => [entry.key, entry.amount]));
}

export { buildStateIncomeForecast, toAmounts };
