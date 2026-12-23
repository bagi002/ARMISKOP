import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { resolveViewTarget } from './stateEconomyViewUi.js';
import { resolveEntryDestination, resolveSettlementPeriod } from './stateSettlementDeskUi.js';

const BOOKED_TRANSFER_KEYS = new Set([
  STATE_INCOME.BUDGET_TRANSFER, STATE_INCOME.STATE_CREDIT_RECEIVED, STATE_EXPENSE.BUDGET_TRANSFER
]);
const EXTRA_DESTINATIONS = {
  [STATE_INCOME.IMF_LOAN_RECEIVED]: 'debts',
  [STATE_EXPENSE.UN_CONTRIBUTION]: 'un',
  [STATE_EXPENSE.UNIVERSITY_UPKEEP]: 'budgets'
};

function buildLedgerPeriods(record, kind) {
  const turns = record[kind === 'income' ? 'incomes' : 'expenses'] ?? {};
  const yearly = (record.years?.[kind] ?? []).map((ledger) => ({
    value: `year-${ledger.year}`,
    label: `${ledger.year}.${ledger.isInProgress ? ' · u toku' : ''}`,
    ledger
  }));
  const latest = ['current', 'last'].flatMap((value) => {
    const turn = turns[value];
    if (!turn?.hasData) return [];
    return [{
      value, ledger: turn,
      label: `${resolveSettlementPeriod(turn.year, turn.month, turn.turnNumber)}${turn.isInProgress ? ' · u toku' : ''}`
    }];
  });
  return [...yearly, ...latest];
}

function resolveLedgerDetail(ledger, key) {
  const item = ledger?.groups?.flatMap((group) => group.items).find((row) => row.key === key);
  if (!item) return null;
  const estimated = Number(ledger.estimated?.[key] ?? 0);
  return { ...item, estimated, booked: item.amount - estimated };
}

function resolveRelatedLedgerView(views, kind, key) {
  const target = EXTRA_DESTINATIONS[key] ? resolveViewTarget(EXTRA_DESTINATIONS[key], views) : resolveEntryDestination({ key, kind }, views);
  return target && target.key !== 'ledger' ? { key: target.key, label: target.label } : null;
}

function resolveLedgerTransfers(record, kind, key) {
  if (!BOOKED_TRANSFER_KEYS.has(key)) return null;
  return (record.transfers ?? []).filter((transfer) => kind === 'income'
    ? transfer.toStateId === Number(record.state.id) && (key === STATE_INCOME.BUDGET_TRANSFER ? transfer.mode === 'grant' : transfer.mode === 'credit')
    : transfer.fromStateId === Number(record.state.id));
}

export { buildLedgerPeriods, resolveLedgerDetail, resolveLedgerTransfers, resolveRelatedLedgerView };
