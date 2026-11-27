// Situacioni faktori premijera za raspodjelu budzeta (REQ-SW-715): kontinualni mnozioci tezine profila
// umjesto prekidaca praga, da odluka ne skace iz krajnosti u krajnost kada nezaposlenost predje granicu.
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round2 = (value) => Math.round(value * 100) / 100;

// Labavost: 5% nezaposlenih = 0, 50% i vise = 1. Zategnutost: 6% = 0, 0% = 1.
const SLACK_FROM = 5;
const SLACK_SPAN = 45;
const TIGHT_FROM = 6;
const LOW_INFRASTRUCTURE = 40;

// Prijetnja u miru (REQ-SW-715): odnos najjaceg neprijateljski raspolozenog susjeda prema nasoj vojsci.
const HOSTILE_RELATION = -20;
const PEACE_MILITARY_FLOOR = 0.9;
const PEACE_MILITARY_CEIL = 1.4;

function resolvePeaceThreat({ ownPoints = 0, neighbors = [] } = {}) {
  const hostile = neighbors.filter((entry) => Number(entry.relation) <= HOSTILE_RELATION);
  if (!hostile.length) return { factor: PEACE_MILITARY_FLOOR, ratio: 0, hostileCount: 0 };
  const strongest = Math.max(...hostile.map((entry) => Math.max(0, Number(entry.points) || 0)));
  const ratio = strongest / Math.max(1, Number(ownPoints) || 0);
  const factor = Math.max(PEACE_MILITARY_FLOOR, Math.min(PEACE_MILITARY_CEIL, 1 + 0.3 * (ratio - 0.8)));
  return { factor: round2(factor), ratio: round2(ratio), hostileCount: hostile.length };
}

// input = { labor: summarizeLaborMarket, universities: broj | null, infrastructureAvg: prosjek | null,
//   militaryFactor: iz resolvePeaceThreat | 1 }. Vraca { factors: { kasa: mnozilac }, reasons: [] }.
function resolveBudgetSituation({ labor = null, universities = null, infrastructureAvg = null, militaryFactor = 1 } = {}) {
  const factors = { industry: 1, infrastructure: 1, education: 1, military: 1, foreign: 1 };
  const reasons = [];
  if (labor && labor.residents > 0) {
    const unemployment = Number(labor.unemploymentPercent) || 0;
    const slack = clamp01((unemployment - SLACK_FROM) / SLACK_SPAN);
    const tight = clamp01((TIGHT_FROM - unemployment) / TIGHT_FROM);
    factors.industry = 1 + 0.5 * slack - 0.4 * tight;
    factors.infrastructure = 1 - 0.35 * slack;
    factors.education = 1 + 0.6 * tight - 0.2 * slack;
    if (slack > 0) reasons.push(`nezaposlenost ${unemployment.toFixed(1)}%: industrija x${round2(factors.industry)}, infrastruktura x${round2(factors.infrastructure)}`);
    if (tight > 0) reasons.push(`nezaposlenost ${unemployment.toFixed(1)}%: fale radnici, obrazovanje x${round2(factors.education)}`);
  }
  if (universities === 0) {
    factors.education = Math.max(factors.education, 1.15);
    reasons.push('drzava nema univerzitet: obrazovanje bar x1.15');
  }
  if (Number.isFinite(infrastructureAvg) && infrastructureAvg !== null && infrastructureAvg < LOW_INFRASTRUCTURE) {
    factors.infrastructure *= 1.15;
    reasons.push(`niska infrastruktura (prosjek ${Math.round(infrastructureAvg)}): infrastruktura x1.15`);
  }
  if (Number.isFinite(Number(militaryFactor)) && Number(militaryFactor) !== 1) factors.military = Number(militaryFactor);
  Object.keys(factors).forEach((key) => { factors[key] = round2(factors[key]); });
  return { factors, reasons };
}

export { HOSTILE_RELATION, resolveBudgetSituation, resolvePeaceThreat };
