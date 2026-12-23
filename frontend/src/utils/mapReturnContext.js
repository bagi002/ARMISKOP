import { RETURN_PARAM } from './cityReturnPath.js';
import { normalizeMapBranch } from './mapBranchFilterUi.js';
import { resolveMapSelection } from './mapScreenUi.js';

const MAP_MODES = ['states', 'confederations', 'nationalities'];
const CONTEXT_PARAMS = ['selection', 'mapMode', 'mapCities', 'mapUnits', 'mapBranch', 'camera'];

function readMapContext(params) {
  const match = /^(state|city|unit)-(\d+)$/.exec(params.get('selection') ?? '');
  const mode = params.get('mapMode');
  const coordinates = params.get('camera')?.split(',').map(Number);
  const camera = coordinates?.length === 3 && coordinates.every(Number.isFinite) && coordinates[2] > 0
    ? { cx: coordinates[0], cy: coordinates[1], zoomRatio: coordinates[2] }
    : null;

  return {
    selection: match ? { kind: match[1], id: match[2] } : null,
    mode: MAP_MODES.includes(mode) ? mode : 'states',
    areCitiesVisible: params.get('mapCities') !== '0',
    areUnitsVisible: params.get('mapUnits') !== '0',
    unitBranch: normalizeMapBranch(params.get('mapBranch')),
    camera
  };
}

function writeMapContext(params, { selection, view, camera, keepView = false }) {
  const next = new URLSearchParams(params);
  CONTEXT_PARAMS.forEach((key) => next.delete(key));
  if (!selection && !keepView) return next;
  next.delete('unit');
  if (selection) next.set('selection', selection.key);
  if (view.mode !== 'states') next.set('mapMode', view.mode);
  if (!view.areCitiesVisible) next.set('mapCities', '0');
  if (!view.areUnitsVisible) next.set('mapUnits', '0');
  if (view.unitBranch && view.unitBranch !== 'all') next.set('mapBranch', view.unitBranch);
  if (camera) next.set('camera', [camera.cx, camera.cy, camera.zoomRatio].map((value) => Number(value.toFixed(4))).join(','));
  return next;
}

function mapReturnHref(simulationId, params) {
  const search = new URLSearchParams();
  CONTEXT_PARAMS.forEach((key) => {
    if (params.has(key)) search.set(key, params.get(key));
  });
  return `/simulations/${simulationId}/map?${search}`;
}

function resolveMapReturnPath(params, simulationId) {
  const from = params.get(RETURN_PARAM);
  const prefix = `/simulations/${simulationId}/map?`;
  if (!from?.startsWith(prefix)) return null;
  const source = new URLSearchParams(from.slice(prefix.length));
  const context = readMapContext(source);
  return context.selection || context.camera ? mapReturnHref(simulationId, source) : null;
}

function restoreMapSelection(selection, scene, showCities) {
  if (!selection || selection.kind === 'unit') return null;
  if (selection.kind === 'city') {
    if (!showCities) return null;
    const city = scene.cities.find((entry) => String(entry.id) === selection.id);
    return resolveMapSelection({ kind: 'city', city });
  }
  const state = scene.states.find((entry) => String(entry.key) === selection.id);
  return state ? resolveMapSelection({ kind: 'state', stateKey: state.key }) : null;
}

export { mapReturnHref, readMapContext, resolveMapReturnPath, restoreMapSelection, writeMapContext };
