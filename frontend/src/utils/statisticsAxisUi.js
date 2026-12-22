// Izračunavanje okruglih vrijednosti (nice ticks) i kratkih oznaka za Y-osu grafikona statistike (REQ-SW-1352).
const BILLION = 1e9;
const MILLION = 1e6;
const NICE_MULTIPLIERS = Object.freeze([0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]);
const DEFAULT_INTERVALS = 5;
const MIN_INTERVALS = 2;
const MAX_INTERVALS = 6;
const LOCALE = 'sr-RS';

function normalizeZero(value) {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

function stepDecimals(step) {
  if (!Number.isFinite(step) || step <= 0 || step >= 1) return 0;
  return Math.min(8, Math.max(0, Math.ceil(-Math.log10(step) - 1e-12)));
}

function cleanByStep(value, step) {
  const decimals = stepDecimals(step);
  return normalizeZero(decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value));
}

function isPercentUnit(unit) {
  return typeof unit === 'string' && unit.includes('%');
}

function normalizeInputRange(rawMin, rawMax) {
  const a = Number.isFinite(Number(rawMin)) ? Number(rawMin) : 0;
  const b = Number.isFinite(Number(rawMax)) ? Number(rawMax) : 0;
  const min = Math.min(a, b);
  const max = Math.max(a, b);
  if (min !== max) return { min, max };
  if (min === 0) return { min: 0, max: 1 };
  const pad = Math.abs(min) < 1 ? Math.abs(min) * 0.5 : Math.max(1, Math.abs(min) * 0.2);
  return { min: min - pad, max: max + pad };
}

function buildTicks(min, max, step) {
  const count = Math.round((max - min) / step);
  const ticks = [];
  for (let index = 0; index <= count; index += 1) {
    ticks.push(cleanByStep(min + index * step, step));
  }
  if (ticks.length > 0) {
    ticks[0] = cleanByStep(min, step);
    ticks[ticks.length - 1] = cleanByStep(max, step);
  }
  return ticks;
}

function evaluateCandidate(rawMin, rawMax, span, rawStep, targetIntervals) {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return null;
  const step = cleanByStep(rawStep, rawStep);
  if (step <= 0) return null;
  let min = cleanByStep(Math.floor(rawMin / step) * step, step);
  let max = cleanByStep(Math.ceil(rawMax / step) * step, step);
  // Zaštita od plutajućeg zareza: stvarne krajnje vrijednosti moraju uvijek stati u [min, max].
  if (min > rawMin) min = cleanByStep(min - step, step);
  if (max < rawMax) max = cleanByStep(max + step, step);
  const intervals = Math.round((max - min) / step);
  if (intervals < 1) return null;
  const waste = ((max - min) - span) / span;
  const score = Math.abs(intervals - targetIntervals) + waste * 1.5;
  return { min, max, step, intervals, score };
}

// Vraća { min, max, step, ticks } gdje je step oblika (1 | 2 | 5) × 10^k i važi min <= rawMin, max >= rawMax.
function computeNiceTicks(rawMin, rawMax, options = {}) {
  const { targetIntervals = DEFAULT_INTERVALS } = options;
  const { min: lo, max: hi } = normalizeInputRange(rawMin, rawMax);
  const span = hi - lo;
  const magnitude = 10 ** Math.floor(Math.log10(span / Math.max(1, targetIntervals)));
  const candidates = NICE_MULTIPLIERS
    .map((multiplier) => evaluateCandidate(lo, hi, span, multiplier * magnitude, targetIntervals))
    .filter(Boolean);
  const preferred = candidates.filter((item) => item.intervals >= MIN_INTERVALS && item.intervals <= MAX_INTERVALS);
  const pool = preferred.length > 0 ? preferred : candidates;
  const best = pool.reduce((winner, item) => (item.score < winner.score ? item : winner));
  return {
    min: best.min,
    max: best.max,
    step: best.step,
    ticks: buildTicks(best.min, best.max, best.step)
  };
}

function formatScaledUnit(value, divisor, suffix) {
  const scaled = normalizeZero(value / divisor);
  return `${scaled.toLocaleString(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${suffix}`;
}

// Kratka oznaka za Y-osu u srpskom formatu (tačka za hiljade, zarez za decimale; skraćuje na mil. i mlrd.).
function formatAxisTick(value, options = {}) {
  const { step, unit } = options;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  const clean = normalizeZero(numeric);
  const percent = options.isPercent ?? isPercentUnit(unit);
  if (percent) {
    const decimals = step ? stepDecimals(step) : 1;
    const formatted = clean.toLocaleString(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: Math.max(0, decimals) });
    return `${formatted}%`;
  }
  const abs = Math.abs(clean);
  if (abs >= BILLION) return formatScaledUnit(clean, BILLION, 'mlrd.');
  if (abs >= MILLION) return formatScaledUnit(clean, MILLION, 'mil.');
  const decimals = step ? stepDecimals(step) : (Number.isInteger(clean) ? 0 : 2);
  return clean.toLocaleString(LOCALE, { minimumFractionDigits: 0, maximumFractionDigits: Math.max(0, decimals) });
}

export { computeNiceTicks, formatAxisTick, isPercentUnit };
