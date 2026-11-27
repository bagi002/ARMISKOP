import { AGENT_PARAMETERS, clampParameterValue } from '../agentParameterCatalog.js';
import { clampLearnedContractMargin } from './commercialPolicy.js';

// Eksperimenti politike (plan 10.2): jedan parametar na 4 poteza, jedan za drugim; presudu daje kod.
// Vracen korak pauzira parametar COOLDOWN_TURNS poteza, a sledeci pokusaj ide u suprotnom smeru (gore-dole bez uskih raspona).
const EXPERIMENT_TURNS = 4;
const COOLDOWN_TURNS = 4;
const GOAL_LEVERS = Object.freeze({
  profit: [['priceAggressiveness', 1], ['minNewProductionMargin', 1]],
  growth: [['priceAggressiveness', -1], ['concessionRate', 1]],
  safety: [['preferredAdvance', 1], ['investmentShare', -1]],
  reliability: [['stockTargetTurns', 1], ['targetUtilization', -1]],
  innovation: [['researchShare', 1], ['successorThreshold', -1]]
});
const STOCK_PARAMETERS = new Set(['stockTargetTurns', 'speculativeStockTurns', 'targetUtilization']);
const DEAL_PARAMETERS = new Set(['preferredAdvance', 'concessionRate', 'minContractMargin', 'buyerStrictness', 'loyaltyDiscount', 'strategicWeight']);

function isExperimentable(key, parameters, currentTurn) {
  const definition = AGENT_PARAMETERS.find((entry) => entry.key === key);
  const row = parameters.find((entry) => entry.key === key);
  if (!definition || definition.changedBy !== 'agent' || !row) return false;
  // Parametar koji je trziste nedavno korigovalo nije kandidat (inace bi eksperiment ponistio korekciju).
  if (row.source === 'learning' && Number(row.updatedTurn ?? -99) > Number(currentTurn) - EXPERIMENT_TURNS) return false;
  return Number(row.cooldownUntil ?? -1) <= Number(currentTurn);
}

// Smer poluge: posle vracenog koraka u istom smeru probaj suprotni, posle zadrzanog nastavi isti.
function resolveLeverDirection(key, direction, history) {
  const last = (history ?? []).find((experiment) => experiment.paramKey === key && experiment.status !== 'running');
  if (!last || last.status !== 'reverted') return direction;
  const lastDirection = Math.sign(Number(last.newValue) - Number(last.oldValue));
  return lastDirection === direction ? -direction : direction;
}

// Kandidati eksperimenta: preporuka iz najslabijeg cilja + ostali dozvoljeni parametri (agent uzima preporuceni).
function buildExperimentCandidates(parameters, weakestGoal, currentTurn, history = []) {
  const suggested = (GOAL_LEVERS[weakestGoal] ?? [])
    .map(([key, direction]) => ({ key, direction: resolveLeverDirection(key, direction, history), suggested: true }));
  const others = AGENT_PARAMETERS
    .filter((definition) => definition.changedBy === 'agent' && !suggested.some((entry) => entry.key === definition.key))
    .map((definition) => ({ key: definition.key, direction: 0, suggested: false }));

  return [...suggested, ...others]
    .filter((entry) => isExperimentable(entry.key, parameters, currentTurn))
    .map((entry) => {
      const row = parameters.find((parameter) => parameter.key === entry.key);
      const definition = AGENT_PARAMETERS.find((parameter) => parameter.key === entry.key);
      const values = [-1, 1].map((sign) => {
        let next = clampParameterValue(entry.key, Number(row.value) + sign * definition.step);
        if (entry.key === 'minContractMargin') next = clampLearnedContractMargin(next);
        return next;
      }).filter((value) => value !== Number(row.value));
      return { ...entry, label: definition.label, currentValue: Number(row.value), allowedValues: [...new Set(values)] };
    })
    .filter((entry) => entry.allowedValues.length > 0);
}

// Primarni pokazatelj parametra (vise je bolje).
function resolveExperimentMetric(key, metrics) {
  if (STOCK_PARAMETERS.has(key)) {
    return -(Number(metrics.holdingCost4 || 0) + Number(metrics.lostSalesMargin4 || 0)) / Math.max(1, Number(metrics.unitsSold4 || 0));
  }
  if (DEAL_PARAMETERS.has(key)) {
    return Number(metrics.contractMargin4 || 0) / Math.max(1, Number(metrics.negotiations4 || 0));
  }
  return Number(metrics.goalScore || 0);
}

function resolveImprovement(before, after) {
  const base = Number(before);
  const next = Number(after);
  if (Math.abs(base) < 1e-9) return next > 0.05 ? 1 : next < -0.05 ? -1 : 0;
  return (next - base) / Math.abs(base);
}

// Zadrzi uz >= 5% poboljsanja, pad skora najvise 3% i isporuke na vreme >= 90%; smetnje daju "nepouzdano".
function judgeExperiment({ experiment, metricAfter, scoreAfter, onTimeRate, disturbed }) {
  if (disturbed) return { verdict: 'unreliable', improvement: 0 };
  const improvement = resolveImprovement(experiment.baseline, metricAfter);
  const scoreDrop = resolveImprovement(experiment.baselineScore, scoreAfter);
  const keep = improvement >= 0.05 && scoreDrop >= -0.03 && Number(onTimeRate ?? 1) >= 0.9;
  return { verdict: keep ? 'kept' : 'reverted', improvement: Number(improvement.toFixed(4)) };
}

export {
  COOLDOWN_TURNS,
  EXPERIMENT_TURNS,
  GOAL_LEVERS,
  buildExperimentCandidates,
  judgeExperiment,
  resolveExperimentMetric
};
