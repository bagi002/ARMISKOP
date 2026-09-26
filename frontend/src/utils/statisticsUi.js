import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

const SERIES_PALETTE = ['#6fa8dc', '#e06666', '#93c47d', '#f6b26b', '#8e7cc3', '#76a5af', '#ffd966', '#c27ba0', '#a4c2f4', '#b6d7a8'];

const STATE_METRICS = [
  { key: 'territory', label: 'Teritorija', format: (value) => `${formatRoundedNumber(value)} km2` },
  { key: 'population', label: 'Stanovnistvo', format: (value) => formatRoundedNumber(value) },
  { key: 'armyPoints', label: 'Poeni vojske', format: (value) => formatRoundedNumber(value) },
  { key: 'budget', label: 'Budzet', format: (value) => formatRoundedCurrency(value) }
];

const CATEGORY_MODES = [
  { key: 'points', label: 'Poeni', format: (value) => formatRoundedNumber(value) },
  { key: 'quantity', label: 'Broj komada', format: (value) => formatRoundedNumber(value) }
];

function paletteColor(index) {
  return SERIES_PALETTE[index % SERIES_PALETTE.length];
}

function formatTurnLabel(turn) {
  return `${String(turn.month).padStart(2, '0')}/${turn.year}`;
}

// Vrednosti serije po potezu: Map(turnNumber -> broj).
function seriesValues(series, readValue) {
  return new Map(series.map((point) => [point.turnNumber, Number(readValue(point) ?? 0)]));
}

function categoryLines(series, categories, mode) {
  return categories.map((category, index) => ({
    key: category.key,
    label: category.label,
    color: paletteColor(index),
    values: seriesValues(series, (point) => point.categories?.[category.key]?.[mode] ?? 0)
  }));
}

// Poslednja vrednost, promena od prethodnog poteza i od prvog snimka.
function summarizeValues(series, readValue) {
  if (series.length === 0) return { current: 0, sincePrevious: 0, sinceStart: 0 };
  const current = Number(readValue(series.at(-1)) ?? 0);
  const previous = series.length > 1 ? Number(readValue(series.at(-2)) ?? 0) : current;
  return { current, sincePrevious: current - previous, sinceStart: current - Number(readValue(series[0]) ?? 0) };
}

export {
  CATEGORY_MODES,
  STATE_METRICS,
  categoryLines,
  formatTurnLabel,
  paletteColor,
  seriesValues,
  summarizeValues
};
