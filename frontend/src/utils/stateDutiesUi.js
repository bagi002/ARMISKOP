import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS } from './stateFinanceUi.js';
import { buildSettlementEntries } from './stateSettlementDeskUi.js';

// Obaveze države (REQ-SW-1387, REQ-SW-1427): šta se plaća u sljedećem obračunu, šta kasnije, šta stiže nama i šta je završeno.
const DUTY_FILTERS = Object.freeze([
  { key: 'all', label: 'Sve' },
  { key: 'debts', label: 'Dugovi i krediti' },
  { key: 'contracts', label: 'Rate ugovora' },
  { key: 'upkeep', label: 'Održavanje i plate' },
  { key: 'un', label: 'UN' },
  { key: 'other', label: 'Ostalo' }
]);

// Zbirne stavke obračuna koje spisak prikazuje kao pojedinačne dugove.
const DEBT_ITEMS = Object.freeze({
  imf: STATE_EXPENSE.IMF_LOAN_REPAYMENT, creditsTaken: STATE_EXPENSE.STATE_CREDIT_REPAYMENT, reparationsOwed: STATE_EXPENSE.WAR_REPARATIONS
});
const DUTY_GROUPS = Object.freeze([
  { key: 'now', title: 'Plaća se u sljedećem obračunu' },
  { key: 'later', title: 'Kasnije' },
  { key: 'incoming', title: 'Nama stiže u sljedećem obračunu' },
  { key: 'closed', title: 'Završeno' }
]);
const ITEM_KINDS = Object.freeze({
  [STATE_EXPENSE.ARMY_UPKEEP]: 'upkeep',
  [STATE_EXPENSE.SOLDIER_SALARY]: 'upkeep',
  [STATE_EXPENSE.UNIVERSITY_UPKEEP]: 'upkeep',
  [STATE_EXPENSE.SCIENCE_EQUIPMENT]: 'upkeep',
  [STATE_EXPENSE.UN_TAX]: 'un',
  [STATE_EXPENSE.UN_FINE]: 'un',
  [STATE_EXPENSE.WEAPON_PROCUREMENT]: 'contracts'
});
const KIND_LABELS = Object.freeze(Object.fromEntries(DUTY_FILTERS.map(({ key, label }) => [key, label])));
const CLOSED_CONTRACTS = new Set(['completed', 'cancelled']);

function debtDuty(debt, incoming, turn, factor = 1) {
  const isActive = debt.status === 'active';
  return {
    id: `${debt.kind}-${debt.id}`, source: 'debt', kind: 'debts', kindLabel: DEBT_KIND_LABELS[debt.kind] ?? debt.kind, incoming, debt,
    label: debt.counterpartName ?? debt.lenderName, dueTurn: isActive ? turn : null,
    group: !isActive ? 'closed' : incoming ? 'incoming' : 'now',
    amount: isActive ? (debt.nextInstallment ?? debt.installmentAmount) * factor : debt.installmentAmount, isClosed: !isActive,
    dueText: isActive ? null : DEBT_STATUS_LABELS[debt.status] ?? debt.status
  };
}

function itemDuty(item, turn) {
  const kind = ITEM_KINDS[item.key] ?? 'other';
  return {
    id: item.key, source: 'item', kind, kindLabel: KIND_LABELS[kind], label: item.label, amount: item.amount, item,
    isEstimate: Boolean(item.isEstimate), dueTurn: turn, group: 'now'
  };
}

// Dugovi jedne vrste u zbiru daju stavku obračuna: ona već sadrži popust na reparacije, pa ga dobija i svaka rata.
function owedDuties(record, turn) {
  const items = record.obligations?.items;
  return Object.entries(DEBT_ITEMS).flatMap(([list, key]) => {
    const debts = record.debts?.[list] ?? [];
    const due = debts.filter(({ status }) => status === 'active').reduce((sum, debt) => sum + (debt.nextInstallment ?? debt.installmentAmount), 0);
    const item = items?.find((entry) => entry.key === key);
    return debts.map((debt) => debtDuty(debt, false, turn, item && due > 0 ? item.amount / due : 1));
  });
}

function contractDuties(contracts, turn) {
  return (contracts ?? []).filter(({ status }) => !CLOSED_CONTRACTS.has(status)).flatMap((contract) => (contract.installments ?? [])
    .filter(({ status }) => status === 'due')
    .map((installment) => ({
      id: `ugovor-${contract.id}-${installment.seq}`, source: 'contract', kind: 'contracts', kindLabel: 'Rata ugovora',
      label: `${contract.companyName}: ${contract.productName}`, amount: installment.amount, dueTurn: installment.dueTurn,
      group: installment.dueTurn <= turn + 1 ? 'now' : 'later',
      contract, installment
    })));
}

// `contracts` je null dok se ne učitaju; tada rate ugovora predstavlja zbirna stavka obračuna.
function buildStateDuties(record, contracts = null) {
  const turn = Number(record.simulation?.turnNumber ?? 0);
  const debts = record.debts ?? {};
  const owed = owedDuties(record, turn);
  const receivable = [...(debts.creditsGiven ?? []), ...(debts.reparationsReceived ?? [])].map((debt) => debtDuty(debt, true, turn));
  const installments = contractDuties(contracts, turn);
  const hasDueInstallment = installments.some(({ group }) => group === 'now');
  const listed = new Set(Object.entries(DEBT_ITEMS).filter(([list]) => (debts[list] ?? []).some(({ status }) => status === 'active')).map(([, key]) => key));
  const items = buildSettlementEntries(record).expense
    .filter(({ key }) => !listed.has(key))
    .filter(({ key }) => !(key === STATE_EXPENSE.WEAPON_PROCUREMENT && hasDueInstallment))
    .map((item) => itemDuty(item, turn));
  const orderOf = (duty) => DUTY_GROUPS.findIndex(({ key }) => key === duty.group);
  return [...owed, ...items, ...installments, ...receivable].sort((left, right) => orderOf(left) - orderOf(right)
    || (left.group === 'later' ? left.dueTurn - right.dueTurn : 0) || right.amount - left.amount);
}

function buildDutyFilters(duties) {
  return DUTY_FILTERS.map((filter) => ({ ...filter, count: filter.key === 'all' ? duties.length : duties.filter(({ kind }) => kind === filter.key).length }));
}

function filterDuties(duties, filter) {
  return filter === 'all' ? duties : duties.filter(({ kind }) => kind === filter);
}

// Dijelovi spiska sa zbirom prikazanih stavki; uz izabranu vrstu prvi dio kaže i koliko se plaća ukupno. Prvi dio postoji i kad je prazan.
function groupDuties(duties, rows) {
  const totalOf = (list, group) => list.filter((duty) => duty.group === group).reduce((sum, { amount }) => sum + amount, 0);
  return DUTY_GROUPS.filter(({ key }) => key === 'now' || rows.some(({ group }) => group === key)).map((group) => ({
    ...group, total: group.key === 'closed' ? null : totalOf(rows, group.key),
    fullTotal: group.key === 'now' && rows.length < duties.length ? totalOf(duties, 'now') : null,
    isEstimate: rows.some((duty) => duty.group === group.key && duty.isEstimate)
  }));
}

export { buildDutyFilters, buildStateDuties, filterDuties, groupDuties };
