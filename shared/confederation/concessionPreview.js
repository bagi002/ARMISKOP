import { decideRightsDemand } from './confederationBalancePolicy.js';
import { CONCESSION_LIMITS } from './concessionPolicy.js';

// Pregled ustupka za predlog igrača-članice (REQ-SW-1312, Issue #697): ista odluka KF kao za stvarni zahtjev
// (REQ-SW-744 / REQ-SW-745 / REQ-SW-833 / REQ-SW-851), probana za smanjenje doprinosa od najvećeg koraka po
// pregovoru naniže. input je ulaz decideRightsDemand bez zahtjeva.
function previewBudgetConcession(input, params = {}) {
  const current = Number(input?.currentContribution);
  if (!Number.isFinite(current) || current <= 0) return { maxCut: 0, askPercent: null, offeredPercent: null, reason: 'Doprinos je već 0%.' };
  let refused = null;
  for (let cut = Math.min(CONCESSION_LIMITS.contributionStepMax, Math.floor(current)); cut >= 1; cut -= 1) {
    const askPercent = current - cut;
    const verdict = decideRightsDemand({ ...input, request: { contributionPercent: askPercent, rules: null } }, params);
    if (verdict.accept) {
      return { maxCut: cut, askPercent, offeredPercent: verdict.counter?.contributionPercent ?? askPercent, reason: verdict.reason };
    }
    refused = verdict;
  }
  return { maxCut: 0, askPercent: null, offeredPercent: null, reason: refused?.reason ?? 'KF ne popušta.' };
}

export { previewBudgetConcession };
