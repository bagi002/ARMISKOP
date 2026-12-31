import { cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

const MIN_MARKER_PX = 3.5;
const MAX_MARKER_PX = 8;

function formatPopulation(value) {
  return formatRoundedNumber(value);
}

function formatPercent(value, digits = 1) {
  return `${Number(value ?? 0).toLocaleString('sr-RS', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

function formatEur(value) {
  return formatRoundedCurrency(value);
}

// Zarada jednog radnika je mali broj, pa ide sa dvije decimale (REQ-SW-1512).
function formatWorkerProfit(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR`;
}

function formatInfrastructure(value) {
  return Number(value ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 1 });
}

function formatMultiplier(value) {
  return `x${Number(value ?? 0).toLocaleString('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Kozmeticko isticanje stope nezaposlenosti u tabelama.
function resolveUnemploymentTone(percent) {
  if (percent >= 75) return 'negative';
  return percent <= 25 ? 'positive' : '';
}

function formatXp(value) {
  return `${Math.floor(Number(value ?? 0)).toLocaleString('sr-RS')} XP`;
}

// Fabrika koja bez ulaganja posle poteza pada nivo istice se upozorenjem.
function resolveFactoryTone(factory) {
  if (factory.dropsNextTurn) return 'bad';
  return factory.xpIntoLevel < factory.xpDecay * 3 && factory.level > 1 ? 'warn' : 'good';
}

// Marker grada u koordinatama mape; poluprecnik u pikselima raste sa korenom broja stanovnika.
function buildCityMarkers(map, cities) {
  const grid = createHexGrid(map.cols, map.rows);
  const maxPopulation = Math.max(1, ...cities.map((city) => city.population));
  return cities.map((city) => {
    const share = Math.sqrt(Math.max(0, city.population) / maxPopulation);
    return {
      ...city,
      x: cellCenterX(grid, city.cell),
      y: cellCenterY(grid, city.cell),
      pixelRadius: MIN_MARKER_PX + (MAX_MARKER_PX - MIN_MARKER_PX) * share
    };
  });
}

function compareBySortKey(left, right, { key, direction }) {
  const leftValue = left[key];
  const rightValue = right[key];
  const comparison = typeof leftValue === 'string' || typeof rightValue === 'string'
    ? String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'sr', { sensitivity: 'base' })
    : Number(leftValue ?? 0) - Number(rightValue ?? 0);
  return direction === 'asc' ? comparison : -comparison;
}

function toggleSort(previous, key) {
  if (previous.key === key) return { key, direction: previous.direction === 'asc' ? 'desc' : 'asc' };
  return { key, direction: 'desc' };
}

function cityPath(simulationId, cityId) {
  return `/simulations/${simulationId}/cities/${cityId}`;
}

function statePath(simulationId, stateId) {
  return `/simulations/${simulationId}/states/${stateId}`;
}

function citiesPath(simulationId, stateId = null) {
  return `/simulations/${simulationId}/cities${stateId ? `?state=${stateId}` : ''}`;
}

function factoriesPath(simulationId, stateId = null) {
  return `/simulations/${simulationId}/factories${stateId ? `?state=${stateId}` : ''}`;
}

export {
  buildCityMarkers,
  citiesPath,
  cityPath,
  factoriesPath,
  statePath,
  compareBySortKey,
  formatEur,
  formatInfrastructure,
  formatMultiplier,
  formatPercent,
  formatPopulation,
  formatWorkerProfit,
  formatXp,
  resolveFactoryTone,
  resolveUnemploymentTone,
  toggleSort
};
