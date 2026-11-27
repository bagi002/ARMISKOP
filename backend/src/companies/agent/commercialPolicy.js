// Jedinstvena komercijalna politika agenta (REQ-SW-692): meki plafon ucenja marze,
// skala oportuniteta po iskoriscenosti, format PRICE poruke. Compose, ucenje i sjednica dijele ovo.
import { REJECTION_REASONS } from '../negotiationStrategyPolicy.js';

const LEARNED_MARGIN_CEILING = 0.15;
const MARGIN_CLEAR_GAP = 0.03;
const REJECT_RATE_THRESHOLD = 0.3;
const MIN_REJECT_EVENTS = 3;

function clamp01(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

// Agent ucenjem ne smije ici iznad plafona; GM i katalog i dalje dozvoljavaju do 0.60.
function resolveLearnedMarginCeiling() {
  return LEARNED_MARGIN_CEILING;
}

function clampLearnedContractMargin(value) {
  return Math.min(LEARNED_MARGIN_CEILING, Math.max(0, Number(value) || 0));
}

// Compose i evaluacija: ucenje/eksperiment/initial ne smiju traziti vise od plafona; samo GM smije iznad.
function resolveEffectiveMinContractMargin(value, source = 'learning') {
  const margin = Math.max(0, Number(value) || 0);
  if (source === 'gm') return margin;
  return clampLearnedContractMargin(margin);
}

function resolveMinContractMarginSource(parameterRows) {
  const row = (parameterRows ?? []).find((entry) => (entry.key ?? entry.param_key) === 'minContractMargin');
  return row?.source ?? 'learning';
}

// Pun oportunitet pri ciljnoj iskoriscenosti; pada kad ima slobodnog kapaciteta.
function resolveOpportunityFactor({ utilization = 1, targetUtilization = 0.85 } = {}) {
  const target = Math.max(0.5, Math.min(1, Number(targetUtilization) || 0.85));
  const used = clamp01(utilization);
  if (used >= target) return 1;
  if (target <= 0) return 1;
  return Math.max(0.25, used / target);
}

function resolveCategoryUtilization(lines, committedWorkPoints, currentTurn) {
  const operating = (lines ?? []).filter((line) => ['active', 'idle'].includes(line.state));
  const capacity = operating.reduce((sum, line) => sum + Number(line.capacityPoints || 0), 0);
  if (capacity <= 0) return 1;
  const horizon = 4;
  const work = (committedWorkPoints ?? []).reduce((sum, entry) => {
    const due = Number(entry.dueTurn ?? currentTurn);
    if (due < currentTurn || due > currentTurn + horizon) return sum;
    return sum + Math.max(0, Number(entry.remainingWork || 0));
  }, 0);
  return clamp01(work / (capacity * horizon));
}

function formatPercent(rate) {
  return `${Math.round(Number(rate || 0) * 100)}%`;
}

function formatPriceRejectionMessage({ requiredMargin, bestMarginRate } = {}) {
  if (bestMarginRate == null || !Number.isFinite(Number(bestMarginRate))) {
    return REJECTION_REASONS.PRICE;
  }
  return `${REJECTION_REASONS.PRICE} Trazeno ${formatPercent(requiredMargin)}, najbolje ${formatPercent(bestMarginRate)}.`;
}

export {
  LEARNED_MARGIN_CEILING,
  MARGIN_CLEAR_GAP,
  MIN_REJECT_EVENTS,
  REJECT_RATE_THRESHOLD,
  clampLearnedContractMargin,
  formatPriceRejectionMessage,
  resolveCategoryUtilization,
  resolveEffectiveMinContractMargin,
  resolveLearnedMarginCeiling,
  resolveMinContractMarginSource,
  resolveOpportunityFactor
};
