const ECONOMY_VIEWS_BASE = Object.freeze([
  { key: 'overview', label: 'Pregled' },
  { key: 'budgets', label: 'Budzeti' },
  { key: 'income', label: 'Prihodi' },
  { key: 'expense', label: 'Rashodi' },
  { key: 'loans', label: 'Krediti' },
  { key: 'upkeep', label: 'Odrzavanje vojske' },
  { key: 'un', label: 'UN' }
]);

const CONFEDERATION_CONTRIBUTIONS_VIEW = Object.freeze({ key: 'contributions', label: 'Doprinosi' });

function resolveEconomyViews(isConfederation = false) {
  if (!isConfederation) return ECONOMY_VIEWS_BASE;
  const views = [...ECONOMY_VIEWS_BASE];
  views.splice(1, 0, CONFEDERATION_CONTRIBUTIONS_VIEW);
  return views;
}

const ECONOMY_VIEWS = ECONOMY_VIEWS_BASE;

function resolveEconomyView(value, isConfederation = false) {
  return resolveEconomyViews(isConfederation).some((view) => view.key === value) ? value : 'overview';
}

const COMPARISON_LABELS = Object.freeze({ same_period: 'Isti period lani', previous_year: 'Godina pre' });

function resolveYearHint(ledger) {
  if (!ledger.hasData) return 'bez evidencije';
  const turns = ledger.firstTurn === ledger.lastTurn ? `potez ${ledger.firstTurn}` : `potezi ${ledger.firstTurn}-${ledger.lastTurn}`;
  return `${turns} (${ledger.turnCount} od ${ledger.turnsInYear})`;
}

// Izbor godine: tekuca (knjizeno + procena obracuna poteza u toku) i prethodna (REQ-SW-273).
function buildYearOptions(record) {
  return record.years.expense.map((ledger, index) => ({
    index,
    label: ledger.isInProgress ? `${ledger.year} (u toku)` : String(ledger.year),
    hint: resolveYearHint(ledger)
  }));
}

function resolveYearNote(ledger) {
  if (!ledger.hasData) return null;
  if (ledger.isInProgress) {
    return `Godina u toku: ${resolveYearHint(ledger)}. Potez u toku je knjizeno plus procena obracuna (oznaka "procena"); poredi se sa istim delom prosle godine.`;
  }
  if (ledger.turnCount < ledger.turnsInYear) return `Nepotpuna godina: evidencija postoji za ${ledger.turnCount} od ${ledger.turnsInYear} poteza.`;
  return null;
}

function resolveYearEmptyText(ledger, kind) {
  const noun = kind === 'income' ? 'prihoda' : 'rashoda';
  if (!ledger.hasData) return `Nema evidencije ${noun} za ${ledger.year}. godinu.`;
  if (ledger.total <= 0) return `U ${ledger.year}. godini drzava nije imala ${noun}.`;
  return null;
}

function resolveComparisonLabel(ledger) {
  return COMPARISON_LABELS[ledger.comparison] ?? 'Godina pre';
}

function buildYearHistory(record) {
  return buildYearOptions(record).map((option) => {
    const income = record.years.income[option.index];
    const expense = record.years.expense[option.index];
    const incomeTotal = income.hasData ? income.total : null;
    const expenseTotal = expense.hasData ? expense.total : null;
    return {
      ...option,
      incomeTotal,
      expenseTotal,
      balance: incomeTotal === null || expenseTotal === null ? null : incomeTotal - expenseTotal,
      isEstimate: expense.isInProgress
    };
  });
}

// Budzet sada, sta stize i sta se placa pri sledecem obracunu i budzet posle njega (procena).
function resolveSettlement(record) {
  const inflow = record.incomeForecast?.total ?? 0;
  const outflow = record.obligations?.total ?? 0;
  const budget = Number(record.state.budget ?? 0);
  return { budget, inflow, outflow, after: budget + inflow - outflow };
}

function isEstimatedItem(turn, key) {
  return Number(turn?.estimated?.[key] ?? 0) > 0;
}

function formatSignedEur(formatEur, value) {
  if (value === null || value === undefined) return '-';
  return `${value >= 0 ? '+' : '-'}${formatEur(Math.abs(value))}`;
}

function resolveSignTone(value) {
  if (value === null || value === undefined || Math.abs(value) < 0.5) return '';
  return value > 0 ? 'is-positive' : 'is-negative';
}

function shareOf(amount, max) {
  return max > 0 ? Math.max(2, Math.round((amount / max) * 100)) : 0;
}

export {
  ECONOMY_VIEWS,
  buildYearHistory,
  buildYearOptions,
  formatSignedEur,
  isEstimatedItem,
  resolveComparisonLabel,
  resolveEconomyView,
  resolveEconomyViews,
  resolveSettlement,
  resolveSignTone,
  resolveYearEmptyText,
  resolveYearNote,
  shareOf
};
