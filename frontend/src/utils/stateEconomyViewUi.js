// Ekonomija (REQ-SW-623): cetiri teme umjesto osam; konfederacija ima i temu "Konfederacija".
const ECONOMY_VIEWS_BASE = Object.freeze([
  { key: 'flow', label: 'Tok novca' },
  { key: 'budgets', label: 'Budžeti' },
  { key: 'debts', label: 'Dugovi i krediti' },
  { key: 'obligations', label: 'Obaveze' }
]);

// Komandni sto (REQ-SW-1387): obračun i raspodjela su „Novac“, a dugovi, rate i održavanje „Obaveze“.
const DESK_VIEWS = Object.freeze([
  { key: 'flow', label: 'Novac' },
  { key: 'obligations', label: 'Obaveze' },
  { key: 'ledger', label: 'Knjiga' }
]);

// Vrijednosti ?view= koje na Komandnom stolu otvaraju dio nove kartice: raspodjelu, odnosno filter Obaveza.
const DESK_PARTS = Object.freeze({
  budgets: { view: 'flow', label: 'Raspodjela priliva' },
  debts: { view: 'obligations', label: 'Dugovi i krediti' },
  loans: { view: 'obligations', label: 'Dugovi i krediti', duty: 'debts' },
  contracts: { view: 'obligations', label: 'Rate ugovora' },
  upkeep: { view: 'obligations', label: 'Obaveze' },
  un: { view: 'obligations', label: 'Obaveze' }
});

const CONFEDERATION_VIEW = Object.freeze({ key: 'confederation', label: 'Konfederacija' });

// Stari ?view= kljucevi (prije REQ-SW-623) vode na novu temu; income/expense otvaraju knjigu te vrste.
const LEGACY_ECONOMY_VIEWS = Object.freeze({
  overview: { view: 'flow' },
  income: { view: 'flow', ledger: 'income' },
  expense: { view: 'flow', ledger: 'expense' },
  loans: { view: 'debts' },
  upkeep: { view: 'obligations' },
  un: { view: 'obligations' },
  contributions: { view: 'confederation' }
});

// memberReadOnly (REQ-SW-651): clanica vidi samo Tok novca i Budzete (gdje je novac / raspodjela).
function resolveEconomyViews(isConfederation = false, { memberReadOnly = false, desk = false } = {}) {
  const views = desk ? DESK_VIEWS : ECONOMY_VIEWS_BASE;
  if (memberReadOnly) return views.filter(({ key }) => ['flow', 'budgets', 'ledger'].includes(key));
  return isConfederation ? [...views, CONFEDERATION_VIEW] : views;
}

const ECONOMY_VIEWS = ECONOMY_VIEWS_BASE;

function resolveEconomyView(value, isConfederation = false, options = {}) {
  let key = (options.desk && DESK_PARTS[value]?.view) || (LEGACY_ECONOMY_VIEWS[value]?.view ?? value);
  const opensLedger = LEGACY_ECONOMY_VIEWS[value]?.ledger || ['income', 'expense'].includes(options.ledgerParam);
  if (options.desk && value !== 'budgets' && (key === 'flow' || key == null) && opensLedger) key = 'ledger';
  if (!options.desk && key === 'ledger') key = 'flow';
  const views = resolveEconomyViews(isConfederation, options);
  // Clanica KF (REQ-SW-660): default Tok novca da vidi potrosnju proslih poteza.
  return views.some((view) => view.key === key) ? key : 'flow';
}

// Filter spiska Obaveza iz adrese; bez posebne vrijednosti prikazuje sve.
function resolveDutyFilter(value) {
  return DESK_PARTS[value]?.view === 'obligations' ? DESK_PARTS[value].duty ?? value : 'all';
}

// Kartica ili njen dio do kojeg igrač smije doći; inače null.
function resolveViewTarget(key, views) {
  const own = views.find((view) => view.key === key);
  if (own) return { key: own.key, label: own.label };
  const part = DESK_PARTS[key];
  return part && views.some((view) => view.key === part.view) ? { key, label: part.label } : null;
}

// Vrsta knjige u Toku novca: ?ledger=income|expense, stari ?view=income|expense, inace rashodi.
function resolveLedgerKind(ledgerParam, viewParam) {
  if (ledgerParam === 'income' || ledgerParam === 'expense') return ledgerParam;
  return LEGACY_ECONOMY_VIEWS[viewParam]?.ledger ?? 'expense';
}

function economyViewSearch(current, view, ledger) {
  const next = new URLSearchParams(current);
  next.delete('ledger');
  if (view === 'flow') {
    next.delete('view');
  } else {
    next.set('view', view);
  }
  if (ledger && ['flow', 'ledger'].includes(view)) next.set('ledger', resolveLedgerKind(ledger));
  return next;
}

const COMPARISON_LABELS = Object.freeze({ same_period: 'Isti period lani', previous_year: 'Godina prije' });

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
    return `Godina u toku: ${resolveYearHint(ledger)}. Potez u toku je knjiženo plus procjena obračuna (oznaka "procjena"); poredi se sa istim dijelom prošle godine.`;
  }
  if (ledger.turnCount < ledger.turnsInYear) return `Nepotpuna godina: evidencija postoji za ${ledger.turnCount} od ${ledger.turnsInYear} poteza.`;
  return null;
}

function resolveYearEmptyText(ledger, kind) {
  const noun = kind === 'income' ? 'prihoda' : 'rashoda';
  if (!ledger.hasData) return `Nema evidencije ${noun} za ${ledger.year}. godinu.`;
  if (ledger.total <= 0) return `U ${ledger.year}. godini država nije imala ${noun}.`;
  return null;
}

function resolveComparisonLabel(ledger) {
  return COMPARISON_LABELS[ledger.comparison] ?? 'Godina prije';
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

// Budzet sada, sta stize i sta se placa pri sledecem obracunu (ukljucujuci ulaganja ministara po mandatu) i budzet posle njega (procena).
function resolveSettlement(record) {
  const inflow = record.incomeForecast?.total ?? 0;
  const ministerSpend = Math.max(0, Number(record.ministerForecast?.total ?? 0));
  const outflow = (record.obligations?.total ?? 0) + ministerSpend;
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
  economyViewSearch,
  formatSignedEur,
  isEstimatedItem,
  resolveComparisonLabel,
  resolveDutyFilter,
  resolveEconomyView,
  resolveEconomyViews,
  resolveLedgerKind,
  resolveSettlement,
  resolveSignTone,
  resolveViewTarget,
  resolveYearEmptyText,
  resolveYearNote,
  shareOf
};
