// Snaga clanice KF (REQ-SW-671, REQ-SW-685): 0..100, SAMO prema ostalim clanicama KF.
// Svaki faktor daje tezinu = vrijednost clanice / zbir clanica * broj clanica (1.0 = prosjecna, max 2).
// Faktor bez podataka (zbir clanica 0) se preskace, a tezine ostalih se normalizuju.
// strength = 50 * ponderisani prosjek tezina.

const MEMBER_STRENGTH_FACTORS = Object.freeze([
  { key: 'population', label: 'Stanovništvo', weight: 0.25 },
  { key: 'soldiers', label: 'Vojnici', weight: 0.2 },
  { key: 'turnIncome', label: 'Prihod po potezu', weight: 0.2 },
  { key: 'territory', label: 'Teritorija', weight: 0.15 },
  { key: 'gdpPerCapita', label: 'BDP po stanovniku', weight: 0.1 },
  { key: 'universities', label: 'Univerziteti', weight: 0.1 }
]);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

// Zbir svakog faktora preko clanica (kontekst za computeMemberStrength).
function buildMemberStrengthContext(metricsList) {
  const list = metricsList ?? [];
  const totals = {};
  MEMBER_STRENGTH_FACTORS.forEach(({ key }) => {
    totals[key] = list.reduce((sum, metrics) => sum + positive(metrics?.[key]), 0);
  });
  return { memberCount: Math.max(1, list.length), totals };
}

// Detaljno: tezina svakog faktora i ukupna snaga.
function computeMemberStrengthBreakdown(metrics, { memberCount = 1, totals = {} } = {}) {
  const count = Math.max(1, Number(memberCount) || 1);
  const factors = MEMBER_STRENGTH_FACTORS
    .filter(({ key }) => positive(totals[key]) > 0)
    .map(({ key, label, weight }) => ({
      key,
      label,
      weight,
      ratio: Math.round(clamp((positive(metrics?.[key]) / positive(totals[key])) * count, 0, 2) * 100) / 100
    }));
  const weightSum = factors.reduce((sum, factor) => sum + factor.weight, 0);
  const average = weightSum > 0
    ? factors.reduce((sum, factor) => sum + factor.weight * factor.ratio, 0) / weightSum
    : 1;
  return { strength: Math.round(clamp(50 * average, 0, 100)), factors };
}

function computeMemberStrength(metrics, context) {
  return computeMemberStrengthBreakdown(metrics, context).strength;
}

export {
  MEMBER_STRENGTH_FACTORS,
  buildMemberStrengthContext,
  computeMemberStrength,
  computeMemberStrengthBreakdown
};
