import { FINANCING_ENTRY_TYPES } from './industrySeriesShared.js';

// Novac i kredit po potezu iz knjige (svaka promena novca firme se knjizi) i rashodi po grupama (REQ-SW-184).
const EXPENSE_GROUPS = {
  production: ['production'],
  operations: ['maintenance', 'storage', 'support'],
  interest: ['interest'],
  development: ['investment', 'development', 'research', 'setup'],
  penalties: ['penalty', 'overdue_costs']
};
// Prihod poteza je novac od kupaca: uplate (ranije 'sale' pri predaji) umanjene za povrate (REQ-SW-190) i izvoz (REQ-SW-1490).
const REVENUE_TYPES = new Set(['sale', 'buyer_payment', 'refund', 'export']);
const GROUP_BY_TYPE = new Map(Object.entries(EXPENSE_GROUPS).flatMap(([group, types]) => types.map((type) => [type, group])));

function emptyTurnMoney() {
  return {
    revenue: 0,
    expenses: 0,
    netFlow: 0,
    cashDelta: 0,
    creditDelta: 0,
    expensesByGroup: Object.fromEntries([...Object.keys(EXPENSE_GROUPS), 'other'].map((group) => [group, 0]))
  };
}

function applyEntry(money, entryType, total) {
  money.cashDelta += total;
  if (entryType === 'credit_draw' || entryType === 'credit_repay') money.creditDelta += total;
  if (FINANCING_ENTRY_TYPES.has(entryType)) return;
  money.netFlow += total;
  if (REVENUE_TYPES.has(entryType)) {
    money.revenue += total;
  } else if (total < 0) {
    money.expenses += -total;
    money.expensesByGroup[GROUP_BY_TYPE.get(entryType) ?? 'other'] += -total;
  }
}

// Map companyId -> Map turn -> novac poteza; ledgerRows: zbirovi po (turn, company_id, entry_type).
function indexLedgerByCompany(ledgerRows) {
  const index = new Map();
  ledgerRows.forEach((row) => {
    const companyId = Number(row.company_id);
    const turn = Number(row.turn);
    if (!index.has(companyId)) index.set(companyId, new Map());
    const byTurn = index.get(companyId);
    if (!byTurn.has(turn)) byTurn.set(turn, emptyTurnMoney());
    applyEntry(byTurn.get(turn), row.entry_type, Number(row.total ?? 0));
  });
  return index;
}

// Za svaki prikazani potez: tokovi poteza + novac i kredit na kraju poteza (zbir svih ranijih knjizenja).
function buildCompanyMoneySeries(byTurn, turns) {
  const knownTurns = [...(byTurn?.keys() ?? [])].sort((left, right) => left - right);
  let cash = 0;
  let creditDrawn = 0;
  let cursor = 0;
  return turns.map((turn) => {
    while (cursor < knownTurns.length && knownTurns[cursor] <= turn.turnNumber) {
      const money = byTurn.get(knownTurns[cursor]);
      cash += money.cashDelta;
      creditDrawn += money.creditDelta;
      cursor += 1;
    }
    const { revenue, expenses, netFlow, expensesByGroup } = byTurn?.get(turn.turnNumber) ?? emptyTurnMoney();
    return { revenue, expenses, netFlow, expensesByGroup, cash, creditDrawn: Math.max(0, creditDrawn) };
  });
}

export { EXPENSE_GROUPS, buildCompanyMoneySeries, indexLedgerByCompany };
