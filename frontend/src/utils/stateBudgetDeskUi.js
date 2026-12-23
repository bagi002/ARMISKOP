import { applyMinimumShares } from '../../../shared/economy/stateBudgetMinimumPolicy.js';
import { describeShareDraft, expectedInflow, parseShares, resolvePotCoverage } from './stateBudgetPotsUi.js';

function describeBudgetDraft(budgets, draft) {
  const { categories = [], expectedIncome } = budgets ?? {};
  const validation = describeShareDraft(draft, categories);
  const entered = parseShares(draft);
  const valid = validation.isValid && categories.every(({ key }) => String(draft[key] ?? '').trim() !== '');
  const minimums = Object.fromEntries(categories.map(({ key, minimumShare }) => [key, minimumShare ?? 0]));
  const correction = valid ? applyMinimumShares(entered, minimums) : null;
  const rows = categories.map((pot) => {
    const value = entered[pot.key];
    const applied = correction?.shares[pot.key];
    const currentIncome = Number.isFinite(expectedIncome) ? expectedInflow(expectedIncome, pot.share) : null;
    const draftIncome = currentIncome !== null && applied !== undefined ? expectedInflow(expectedIncome, applied) : null;
    const typed = String(draft[pot.key] ?? '').trim() !== '' && Number.isInteger(value) && value >= 0 && value <= 100 ? value : null;
    // Učinak upisanog procenta vidi se i dok zbir još nije 100% (REQ-SW-1387).
    const previewShare = applied ?? typed;
    const previewIncome = currentIncome === null || previewShare === null ? null : expectedInflow(expectedIncome, previewShare);
    return {
      ...pot,
      value: typed,
      previewIncome,
      previewAfter: previewIncome === null ? null : resolvePotCoverage(pot, previewIncome).after,
      applied,
      currentIncome,
      draftIncome,
      currentAfter: currentIncome === null ? null : resolvePotCoverage(pot, currentIncome).after,
      draftAfter: draftIncome === null ? null : resolvePotCoverage(pot, draftIncome).after
    };
  });
  const message = rows.some(({ value }) => value === null) ? 'Svaki procenat mora biti cijeli broj od 0 do 100.'
    : validation.total !== 100 ? `Zbir je ${validation.total}%. Za čuvanje je potrebno 100%.`
    : correction?.changed ? 'Prikazana procjena uključuje usklađivanje procenata sa minimumima kasa.' : '';
  return { rows, total: validation.total, valid, message };
}

function describePotTransfer(categories, from, to, input) {
  const source = categories.find(({ key }) => key === from);
  const target = categories.find(({ key }) => key === to);
  const amount = Math.round(Number(input) * 100) / 100;
  const available = Math.max(0, source?.balance ?? 0);
  const tooMuch = amount > available + 0.005;
  const valid = Boolean(source && target && from !== to && Number.isFinite(amount) && amount > 0 && !tooMuch);
  return {
    source, target, amount, available, tooMuch, valid,
    sourceAfter: valid ? source.balance - amount : null,
    targetAfter: valid ? target.balance + amount : null
  };
}

function formatTransferAmount(amount) {
  return Number.isFinite(amount) ? `${amount.toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR` : '—';
}

export { describeBudgetDraft, describePotTransfer, formatTransferAmount };
