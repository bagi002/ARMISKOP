import { formatRoundedCurrency } from './displayNumber.js';
import { buildYearHistory, resolveSettlement } from './stateEconomyViewUi.js';
import { expectedInflow } from './stateBudgetPotsUi.js';

// Ekonomija "Moje drzave" (REQ-SW-623): pokazatelji iznad tema, grafik prihoda i rashoda po godinama,
// upozorenje o manjku i pregled izmjena procenata budzeta prije cuvanja.

function signed(value) {
  if (!value) return formatRoundedCurrency(0);
  return `${value > 0 ? '+' : '−'}${formatRoundedCurrency(Math.abs(value))}`;
}

// Cetiri pokazatelja: stize, placa se, saldo obracuna i nas dug (sa ratom po potezu).
function buildEconomyKpis(record) {
  const settlement = resolveSettlement(record);
  const balance = settlement.inflow - settlement.outflow;
  const owed = record.debts?.owedSummary ?? { remainingAmount: 0, installmentPerTurn: 0, activeCount: 0 };
  const hasMinisterSpend = Number(record.ministerForecast?.total ?? 0) > 0;
  return [
    { key: 'inflow', label: 'Stiže pri obračunu', value: formatRoundedCurrency(settlement.inflow), hint: 'porez, fabrike, teritorija, rate', tone: 'green' },
    { key: 'outflow', label: 'Plaća se pri obračunu', value: formatRoundedCurrency(settlement.outflow), hint: hasMinisterSpend ? 'održavanje, rate, UN, nabavka, ulaganja ministara' : 'održavanje, rate, UN, nabavka', tone: 'red' },
    { key: 'balance', label: 'Saldo obračuna', value: signed(balance), hint: balance < 0 ? 'trošiš više nego što stiže' : 'stiže više nego što trošiš', tone: balance < 0 ? 'red' : 'gold', trend: balance < 0 ? 'down' : balance > 0 ? 'up' : null },
    { key: 'debt', label: 'Naš dug', value: formatRoundedCurrency(owed.remainingAmount), hint: owed.activeCount ? `${formatRoundedCurrency(owed.installmentPerTurn)} rata po potezu` : 'bez kredita', tone: owed.remainingAmount > 0 ? 'red' : 'neutral' }
  ];
}

// Manjak sljedeceg obracuna: null kada budzet pokriva obaveze.
function resolveShortage(record) {
  const settlement = resolveSettlement(record);
  return settlement.after < 0 ? { amount: -settlement.after, text: `Nedostaje ${formatRoundedCurrency(-settlement.after)} za obaveze sljedećeg obračuna.` } : null;
}

// Redovi grafika po godinama: sirina traka je udio najveceg iznosa (prihod ili rashod) svih godina.
function buildYearChartRows(record) {
  const history = buildYearHistory(record);
  const max = Math.max(0, ...history.flatMap((row) => [row.incomeTotal ?? 0, row.expenseTotal ?? 0]));
  const width = (value) => (value && max > 0 ? Math.max(1, (value / max) * 100) : 0);
  return history.map((row) => ({
    index: row.index,
    label: row.label,
    hint: row.hint,
    isEstimate: row.isEstimate,
    income: { value: row.incomeTotal, width: width(row.incomeTotal), text: row.incomeTotal === null ? 'bez evidencije' : formatRoundedCurrency(row.incomeTotal) },
    expense: { value: row.expenseTotal, width: width(row.expenseTotal), text: row.expenseTotal === null ? 'bez evidencije' : formatRoundedCurrency(row.expenseTotal) },
    balance: row.balance,
    balanceText: row.balance === null ? '—' : signed(row.balance)
  }));
}

// Sta se mijenja ako se sacuvaju novi procenti: procenat i priliv po potezu po budzetu (samo promijenjeni).
function describeShareChanges(draft, categories, expectedIncome) {
  return (categories ?? []).map((entry) => {
    const from = Number(entry.share) || 0;
    const to = Number(draft?.[entry.key]) || 0;
    const inflowDelta = expectedInflow(expectedIncome, to) - expectedInflow(expectedIncome, from);
    return { key: entry.key, label: entry.label, from, to, inflowDelta, inflowText: signed(inflowDelta) };
  }).filter((change) => change.from !== change.to);
}

export { buildEconomyKpis, buildYearChartRows, describeShareChanges, resolveShortage };
