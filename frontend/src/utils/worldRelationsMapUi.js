import { formatRelation } from './diplomacyUi.js';
import { createDomainContext, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

const RELATION_SIGN_LABELS = {
  negative: 'Negativan',
  neutral: 'Neutralan',
  positive: 'Pozitivan'
};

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
  const tone = value === 0 ? 'neutral' : value < 0 ? 'negative' : 'positive';
  // I blagi odnos je prepoznatljive nijanse, dok se jači postepeno približava punoj boji.
  const strength = value === 0 ? 0 : 24 + Math.min(100, Math.abs(value)) * 0.68;
  return { value, tone, strength, label: RELATION_SIGN_LABELS[tone], score: formatRelation(value) };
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

export { RELATION_SIGN_LABELS, buildWorldRelationsMap, listWorldRelations, resolveWorldRelationState, worldRelationsMapLabels };
