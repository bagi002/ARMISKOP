import { GOAL_KEYS } from '../companyProfiles.js';

// KPI i skor ciljeva (plan 9.3): svaki KPI se preslikava na 0..1 da skor ne zavisi od velicine simulacije.
function clampUnit(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

function computeKpis(metrics) {
  const revenue = Math.max(0, Number(metrics.revenue4 || 0));
  const previousRevenue = Math.max(0, Number(metrics.revenuePrev4 || 0));
  const margin = revenue > 0 ? Number(metrics.operatingProfit4 || 0) / revenue : (Number(metrics.operatingProfit4 || 0) < 0 ? -0.2 : 0);
  const growth = previousRevenue > 0 ? (revenue - previousRevenue) / previousRevenue : (revenue > 0 ? 0.5 : 0);
  const liquidity = Number(metrics.targetLiquidity) > 0 ? Number(metrics.cash || 0) / Number(metrics.targetLiquidity) : 1;
  const creditShare = Number(metrics.creditDrawn || 0) / Math.max(1, Number(metrics.cash || 0) + Number(metrics.creditDrawn || 0));

  return {
    profit: clampUnit((margin + 0.2) / 0.6),
    growth: clampUnit(0.5 * ((growth + 0.5) / 1) + 0.5 * Math.min(1, Number(metrics.averageShare || 0) * 2.5)),
    safety: clampUnit(Math.min(1, liquidity) - creditShare),
    reliability: clampUnit(metrics.onTimeRate ?? 1) * (1 - Math.min(0.5, Number(metrics.faultCancellations || 0) * 0.1)),
    innovation: clampUnit(0.5 * Number(metrics.newProductSalesShare || 0) + 0.5 * Number(metrics.techRelative ?? 0.5)),
    raw: { operatingMargin: margin, revenueGrowth: growth, liquidity, creditShare }
  };
}

function computeGoalScore(kpis, weights) {
  return Number(GOAL_KEYS.reduce((sum, key) => sum + Number(weights?.[key] || 0) * Number(kpis[key] || 0), 0).toFixed(4));
}

function resolveWeakestGoal(kpis, weights) {
  return [...GOAL_KEYS]
    .filter((key) => Number(weights?.[key] || 0) > 0)
    .sort((left, right) => (Number(kpis[left]) - 1) * Number(weights[left]) - (Number(kpis[right]) - 1) * Number(weights[right]))[0] ?? 'profit';
}

// Korisnost opcije: ocekivana korist po cilju, umanjena za rizik * lambda.
// Nepoznata vrednost je greska ulaza: opcija dobija -1 da je nijedan filter "korisnost > 0" ne propusti tiho.
function resolveOptionUtility({ benefits, weights, risk = 0, riskAversion = 1 }) {
  const gain = GOAL_KEYS.reduce((sum, key) => sum + Number(weights?.[key] || 0) * Number(benefits?.[key] || 0), 0);
  const utility = gain - Number(riskAversion) * Number(risk);
  return Number.isFinite(utility) ? Number(utility.toFixed(4)) : -1;
}

export { computeGoalScore, computeKpis, resolveOptionUtility, resolveWeakestGoal };
