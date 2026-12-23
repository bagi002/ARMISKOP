import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { formatEur } from './cityEconomyUi.js';
import { resolveCurrentMonthName } from './simulationDate.js';
import { resolveSettlement, resolveViewTarget } from './stateEconomyViewUi.js';

const EXPENSE_DESTINATIONS = {
  [STATE_EXPENSE.STATE_CREDIT_REPAYMENT]: 'debts',
  [STATE_EXPENSE.IMF_LOAN_REPAYMENT]: 'debts',
  [STATE_EXPENSE.WAR_REPARATIONS]: 'debts',
  [STATE_EXPENSE.ARMY_UPKEEP]: 'upkeep',
  [STATE_EXPENSE.SOLDIER_SALARY]: 'upkeep',
  [STATE_EXPENSE.UN_TAX]: 'un',
  [STATE_EXPENSE.UN_FINE]: 'un',
  [STATE_EXPENSE.WEAPON_PROCUREMENT]: 'contracts',
  [STATE_EXPENSE.CONFEDERATION_CONTRIBUTION]: 'budgets'
};
const INCOME_DESTINATIONS = {
  [STATE_INCOME.STATE_CREDIT_REPAYMENT]: 'debts',
  [STATE_INCOME.WAR_REPARATIONS]: 'debts',
  [STATE_INCOME.CONFEDERATION_CONTRIBUTION]: 'confederation'
};

const knownAmount = (amount) => Number.isFinite(amount) ? amount : null;

function resolveDeskSettlement(record, fallbackBudget) {
  const budget = knownAmount(record?.state?.budget) ?? knownAmount(fallbackBudget);
  const inflow = knownAmount(record?.incomeForecast?.total);
  const obligations = knownAmount(record?.obligations?.total);
  const ministerSpend = Math.max(0, Number(record?.ministerForecast?.total ?? 0));
  const outflow = obligations === null ? null : obligations + ministerSpend;
  const balance = inflow === null || outflow === null ? null : inflow - outflow;
  const after = budget === null || balance === null
    ? null
    : resolveSettlement({ ...record, state: { budget } }).after;
  return { budget, inflow, outflow, balance, after };
}

function resolveSettlementPeriod(year, month, turnNumber) {
  if (!Number.isInteger(turnNumber) || turnNumber < 0) return 'Period nije dostupan';
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return `Potez ${turnNumber}`;
  return `${resolveCurrentMonthName(month)} ${year} · potez ${turnNumber}`;
}

function resolveLastConfirmed(record) {
  const { last: income } = record?.incomes ?? {};
  const { last: expense } = record?.expenses ?? {};
  const incomes = income?.hasData && !income.isInProgress ? knownAmount(income.total) : null;
  const expenses = expense?.hasData && !expense.isInProgress ? knownAmount(expense.total) : null;
  const turn = incomes !== null ? income : expenses !== null ? expense : null;
  if (!turn) return null;
  return { incomes, expenses, period: resolveSettlementPeriod(turn.year, turn.month, turn.turnNumber) };
}

function buildMinisterEntry(ministerForecast) {
  const total = Math.max(0, Number(ministerForecast?.total ?? 0));
  if (total <= 0) return null;
  const breakdown = (ministerForecast.items ?? [])
    .filter((item) => Number(item.amount) > 0)
    .map((item) => `${item.label}: ${formatEur(item.amount)}`)
    .join(' · ');
  return {
    id: 'expense/minister_investments',
    key: 'minister_investments',
    kind: 'expense',
    label: 'Očekivana ulaganja ministara',
    amount: total,
    detail: breakdown || 'Planirana ulaganja resora po aktivnom mandatu',
    isEstimate: true
  };
}

function buildSettlementEntries(record) {
  const entries = (items, kind) => (items ?? []).map((entry) => ({ ...entry, kind, id: `${kind}/${entry.key}` }));
  const ministerEntry = buildMinisterEntry(record?.ministerForecast);
  const expense = entries(record?.obligations?.items, 'expense');
  if (ministerEntry) expense.push(ministerEntry);
  return {
    income: entries(record?.incomeForecast?.items, 'income'),
    expense
  };
}

function resolveSettlementEntry(entries, selected, after) {
  const all = [...entries.income, ...entries.expense];
  const largest = (items) => items.reduce((max, entry) => !max || entry.amount > max.amount ? entry : max, null);
  return all.find(({ id }) => id === selected)
    ?? (after < 0 ? largest(entries.expense) : largest(entries.income))
    ?? largest(all);
}

function resolveEntryDestination(entry, views) {
  const destinations = entry.kind === 'income' ? INCOME_DESTINATIONS : EXPENSE_DESTINATIONS;
  const target = resolveViewTarget(destinations[entry.key], views);
  return target ?? {
    key: 'ledger',
    kind: entry.kind,
    label: entry.kind === 'income' ? 'Knjiga prihoda' : 'Knjiga rashoda'
  };
}

function formatSettlementAmount(value, signed = false) {
  if (value === null || value === undefined) return '—';
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return `${sign}${formatEur(Math.abs(value))}`;
}

export {
  buildSettlementEntries,
  formatSettlementAmount,
  resolveDeskSettlement,
  resolveEntryDestination,
  resolveLastConfirmed,
  resolveSettlementEntry,
  resolveSettlementPeriod
};
