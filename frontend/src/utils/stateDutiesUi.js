import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS } from './stateFinanceUi.js';

// Obaveze države u jednom spisku po roku (REQ-SW-1387): dugovi i potraživanja, rate ugovora, održavanje, UN i ostalo.
const DUTY_FILTERS = Object.freeze([
  { key: 'all', label: 'Sve' },
  { key: 'debts', label: 'Dugovi i krediti' },
  { key: 'contracts', label: 'Rate ugovora' },
  { key: 'upkeep', label: 'Održavanje i plate' },
  { key: 'un', label: 'UN' },
  { key: 'other', label: 'Ostalo' }
]);

// Zbirne stavke obračuna koje spisak prikazuje kao pojedinačne dugove.
const DEBT_ITEMS = new Set([STATE_EXPENSE.IMF_LOAN_REPAYMENT, STATE_EXPENSE.STATE_CREDIT_REPAYMENT, STATE_EXPENSE.WAR_REPARATIONS]);
const ITEM_KINDS = Object.freeze({
  [STATE_EXPENSE.ARMY_UPKEEP]: 'upkeep',
  [STATE_EXPENSE.SOLDIER_SALARY]: 'upkeep',
  [STATE_EXPENSE.UNIVERSITY_UPKEEP]: 'upkeep',
  [STATE_EXPENSE.UN_TAX]: 'un',
  [STATE_EXPENSE.UN_FINE]: 'un',
  [STATE_EXPENSE.WEAPON_PROCUREMENT]: 'contracts'
});
const KIND_LABELS = Object.freeze(Object.fromEntries(DUTY_FILTERS.map(({ key, label }) => [key, label])));
const CLOSED_CONTRACTS = new Set(['completed', 'cancelled']);
const LAST = Number.MAX_SAFE_INTEGER;

function debtDuty(debt, incoming, turn) {
  const isActive = debt.status === 'active';
  return {
    id: `${debt.kind}-${debt.id}`, source: 'debt', kind: 'debts', kindLabel: DEBT_KIND_LABELS[debt.kind] ?? debt.kind, incoming, debt,
    label: debt.counterpartName ?? debt.lenderName, dueTurn: isActive ? turn : null, order: isActive ? turn : LAST,
    amount: isActive ? debt.nextInstallment ?? debt.installmentAmount : debt.installmentAmount, isClosed: !isActive,
    dueText: isActive ? null : DEBT_STATUS_LABELS[debt.status] ?? debt.status
  };
}

function itemDuty(item, turn) {
  const kind = ITEM_KINDS[item.key] ?? 'other';
  return {
    id: item.key, source: 'item', kind, kindLabel: KIND_LABELS[kind], label: item.label, amount: item.amount, item,
    isEstimate: Boolean(item.isEstimate), dueTurn: turn, order: turn
  };
}

function contractDuties(contracts) {
  return (contracts ?? []).filter(({ status }) => !CLOSED_CONTRACTS.has(status)).flatMap((contract) => (contract.installments ?? [])
    .filter(({ status }) => status === 'due')
    .map((installment) => ({
      id: `ugovor-${contract.id}-${installment.seq}`, source: 'contract', kind: 'contracts', kindLabel: 'Rata ugovora',
      label: `${contract.companyName}: ${contract.productName}`, amount: installment.amount, dueTurn: installment.dueTurn, order: installment.dueTurn,
      contract, installment
    })));
}

// `contracts` je null dok se ne učitaju; tada rate ugovora predstavlja zbirna stavka obračuna.
function buildStateDuties(record, contracts = null) {
  const turn = Number(record.simulation?.turnNumber ?? 0);
  const debts = record.debts ?? {};
  const owed = [...(debts.imf ?? []), ...(debts.creditsTaken ?? []), ...(debts.reparationsOwed ?? [])].map((debt) => debtDuty(debt, false, turn));
  const receivable = [...(debts.creditsGiven ?? []), ...(debts.reparationsReceived ?? [])].map((debt) => debtDuty(debt, true, turn));
  const installments = contractDuties(contracts);
  const hasDueInstallment = installments.some(({ dueTurn }) => dueTurn <= turn + 1);
  const items = (record.obligations?.items ?? [])
    .filter(({ key }) => !(DEBT_ITEMS.has(key) && owed.some(({ isClosed }) => !isClosed)))
    .filter(({ key }) => !(key === STATE_EXPENSE.WEAPON_PROCUREMENT && hasDueInstallment))
    .map((item) => itemDuty(item, turn));
  return [...owed, ...items, ...installments, ...receivable].sort((left, right) => left.order - right.order
    || Number(Boolean(left.incoming)) - Number(Boolean(right.incoming)) || right.amount - left.amount);
}

function buildDutyFilters(duties) {
  return DUTY_FILTERS.map((filter) => ({ ...filter, count: filter.key === 'all' ? duties.length : duties.filter(({ kind }) => kind === filter.key).length }));
}

function filterDuties(duties, filter) {
  return filter === 'all' ? duties : duties.filter(({ kind }) => kind === filter);
}

export { buildDutyFilters, buildStateDuties, filterDuties };
