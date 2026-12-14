import { DEFAULT_LABOR_TIGHT_PERCENT, FULL_SIGNAL_UNEMPLOYMENT_PERCENT } from './laborMarketPolicy.js';

// Ogranicenje ulaganja u jedan univerzitet po potezu (REQ-SW-747, Issue #29).
// Ogranicenje rasporedjuje novac na vise univerziteta; kada drzavi fali radnika, realno je da ulaze vise,
// pa se ogranicenje srazmjerno podize: na pragu manjka radnika x1, do najjaceg signala (<= 0,5%) x2.
const SHORTAGE_CAP_MULTIPLIER_MAX = 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Prag manjka radnika: iz ukljucenog cilja "Manjak radnika", inace podrazumijevani prag zategnutog trzista.
function resolveShortageThreshold(directive) {
  const goal = directive?.goals?.find((entry) => entry.key === 'labor_shortage' && entry.enabled);
  const threshold = Number(goal?.threshold);
  return goal && Number.isFinite(threshold) && threshold >= 0 ? threshold : DEFAULT_LABOR_TIGHT_PERCENT;
}

function resolveShortageCapMultiplier(labor, directive) {
  if (!labor || labor.residents <= 0) return 1;
  const threshold = resolveShortageThreshold(directive);
  const unemployment = Number(labor.unemploymentPercent) || 0;
  if (unemployment > threshold) return 1;
  const span = threshold - FULL_SIGNAL_UNEMPLOYMENT_PERCENT;
  const tightness = span > 0 ? clamp((threshold - unemployment) / span, 0, 1) : 1;
  return 1 + (SHORTAGE_CAP_MULTIPLIER_MAX - 1) * tightness;
}

// Vazece ogranicenje u ovom potezu (0 = bez ogranicenja).
function resolveUniversityCap(directive, labor) {
  const base = Number(directive?.maxPerUniversity) || 0;
  if (base <= 0) return 0;
  return Math.round(base * resolveShortageCapMultiplier(labor, directive));
}

// Jedan pun nivo u potezu prolazi i preko ogranicenja (REQ-SW-506); sljedeci se mjeri zbirom potrosenog i cijene.
function exceedsUniversityCap(uni, cost, cap) {
  return cap > 0 && uni.raised && uni.spent + cost > cap + 1e-6;
}

export {
  SHORTAGE_CAP_MULTIPLIER_MAX,
  exceedsUniversityCap,
  resolveShortageCapMultiplier,
  resolveUniversityCap
};
