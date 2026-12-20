import { describeCoverage, isSharesDraftDirty, sumObligations, sumSharesDraft } from './armyBudgetUi.js';

// Budžeti vojski u Odbrani na Komandnom stolu (REQ-SW-1325, Issue #798): redovi "Važi sada / Nacrt" i nalaz.
const UNASSIGNED_KEY = 'unassigned';
const COVERAGE_TONE = { 'is-good': 'good', 'is-warn': 'warn', 'is-bad': 'bad' };
const draftPercent = (value) => Math.round(Number(value) || 0);

function buildArmyBudgetRows(view, draft) {
  const armies = (view?.armies ?? []).map((army) => {
    const coverage = describeCoverage(army.coverageTurns);
    return {
      key: String(army.armyId),
      army,
      label: army.name,
      share: army.percent,
      value: draft[army.armyId] ?? '',
      delta: draftPercent(draft[army.armyId]) - army.percent,
      balance: army.balance,
      obligations: army.obligations?.total ?? 0,
      coverage: { text: coverage.text, tone: COVERAGE_TONE[coverage.tone] }
    };
  });
  if (!view) return armies;
  const unassignedDraft = Math.max(0, 100 - sumSharesDraft(draft));
  return [...armies, {
    key: UNASSIGNED_KEY,
    army: null,
    label: 'Neraspoređeno',
    share: view.unassigned.percent,
    value: unassignedDraft,
    delta: unassignedDraft - view.unassigned.percent,
    balance: view.unassigned.balance,
    obligations: null,
    coverage: null
  }];
}

function summarizeArmyBudgets(view, draft) {
  const total = sumSharesDraft(draft);
  const negative = view.armies.filter((army) => army.balance < 0);
  const dirty = isSharesDraftDirty(draft, view);
  const rest = Math.max(0, 100 - total);
  let status;
  if (total > 100) status = { tone: 'bad', text: `Vojskama je dodijeljeno ${total}%, a najviše je 100%.` };
  else if (dirty) status = { tone: 'warn', text: `Nacrt nije sačuvan: vojskama ${total}%, neraspoređeno ${rest}%.` };
  else status = { tone: 'quiet', text: `Važeća raspodjela: vojskama ${total}%, neraspoređeno ${rest}%.` };
  return {
    total,
    dirty,
    valid: total <= 100,
    obligations: sumObligations(view),
    negative,
    finding: negative.length
      ? { tone: 'bad', text: `U minusu: ${negative.map((army) => army.name).join(', ')}.` }
      : { tone: 'good', text: 'Nijedna vojska nije u minusu.' },
    status
  };
}

function formatShareDelta(value) {
  if (!value) return '0%';
  return `${value > 0 ? '+' : '−'}${Math.abs(value)}%`;
}

export { UNASSIGNED_KEY, buildArmyBudgetRows, formatShareDelta, summarizeArmyBudgets };
