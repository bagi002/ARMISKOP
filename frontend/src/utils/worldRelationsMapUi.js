import { RELATION_LEVELS, RELATION_MAX, RELATION_MIN, resolveRelationLevel } from '../../../shared/diplomacy/index.js';
import { formatRelation } from './diplomacyUi.js';
import { createDomainContext, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

function formatThreshold(value) {
  const numeric = Number(value);
  if (numeric < 0) return `−${Math.abs(numeric)}`;
  return numeric > 0 ? `+${numeric}` : '0';
}

function describeLevelRange(level, next) {
  if (!Number.isFinite(level.min)) return `ispod ${formatThreshold(next.min)}`;
  if (!next) return `${formatThreshold(level.min)} i više`;
  return `od ${formatThreshold(level.min)} do ispod ${formatThreshold(next.min)}`;
}

const RELATION_SPAN = RELATION_MAX - RELATION_MIN;

// Pet nivoa od najnižeg ka najvišem, direktno iz RELATION_LEVELS (REQ-SW-1365).
const WORLD_RELATION_LEGEND = Object.freeze(
  [...RELATION_LEVELS].reverse().map((level, index, levels) => {
    const next = levels[index + 1];
    const min = Number.isFinite(level.min) ? level.min : RELATION_MIN;
    const max = next ? next.min : RELATION_MAX;
    return Object.freeze({
      key: level.key,
      label: level.label,
      min,
      max,
      weight: max - min,
      percent: Math.round(((min - RELATION_MIN) / RELATION_SPAN) * 1000) / 10,
      rangeLabel: describeLevelRange(level, next)
    });
  })
);

const WORLD_RELATION_TICKS = Object.freeze([
  Object.freeze({ value: RELATION_MIN, label: formatThreshold(RELATION_MIN), percent: 0, edge: 'start' }),
  ...WORLD_RELATION_LEGEND.slice(1).map((item) => Object.freeze({
    value: item.min,
    label: formatThreshold(item.min),
    percent: item.percent,
    edge: null
  })),
  Object.freeze({ value: RELATION_MAX, label: formatThreshold(RELATION_MAX), percent: 100, edge: 'end' })
]);

function buildWorldRelationsMap(map) {
  if (!map?.landCells?.length) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const official = (map.officials ?? map.holders).map((id) => id == null ? null : String(id));
  const { paths, labels } = buildOwnerGeometry(grid, map.landCells, official);
  const { minX, minY, width, height } = domain.bounds;
  const pad = Math.max(2, Math.max(width, height) * 0.035);
  return { paths, labels, viewBox: [minX - pad, minY - pad, width + 2 * pad, height + 2 * pad] };
}

function resolveWorldRelationState(states, requested, map, preferredId) {
  return states.find((state) => String(state.id) === requested)
    ?? states.find((state) => state.id === preferredId)
    ?? states.find((state) => map?.paths[state.id])
    ?? states[0] ?? null;
}

function describeWorldRelation(value) {
  const numeric = Number(value || 0);
  const level = resolveRelationLevel(numeric);
  const tone = numeric === 0 ? 'neutral' : numeric < 0 ? 'negative' : 'positive';
  // I blagi odnos je prepoznatljive nijanse, dok se jači postepeno približava punoj boji.
  const strength = numeric === 0 ? 0 : 24 + Math.min(100, Math.abs(numeric)) * 0.68;
  return { value: numeric, tone, level: level.key, strength, label: level.label, score: formatRelation(numeric) };
}

function listWorldRelations(states, relations, stateId) {
  const byState = new Map();
  for (const { stateAId, stateBId, value } of relations) {
    if (stateAId === stateId) byState.set(stateBId, Number(value));
    if (stateBId === stateId) byState.set(stateAId, Number(value));
  }
  return states.filter(({ id }) => id !== stateId)
    .map((state) => ({ ...state, ...describeWorldRelation(byState.get(state.id) || 0) }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'sr'));
}

function worldRelationsMapLabels(map, states, selected) {
  const [, , width, height] = map.viewBox;
  const fontSize = Math.max(width, height) * 0.021;
  const candidates = states.filter(({ id }) => map.labels[id])
    .sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || map.labels[b.id].cellCount - map.labels[a.id].cellCount);
  const labels = [];
  for (const { id, name } of candidates) {
    const { x, y, cellCount } = map.labels[id];
    if (id !== selected && (cellCount < 10 || labels.length >= 10)) continue;
    const text = name.length > 20 ? `${name.slice(0, 19)}…` : name;
    const halfWidth = text.length * fontSize * 0.25;
    if (labels.some((label) => Math.abs(label.y - y) < fontSize * 1.45
      && Math.abs(label.x - x) < label.halfWidth + halfWidth + fontSize * 0.5)) continue;
    labels.push({ id, text, x, y, halfWidth, fontSize });
  }
  return labels;
}

export {
  WORLD_RELATION_LEGEND,
  WORLD_RELATION_TICKS,
  buildWorldRelationsMap,
  listWorldRelations,
  resolveWorldRelationState,
  worldRelationsMapLabels
};
