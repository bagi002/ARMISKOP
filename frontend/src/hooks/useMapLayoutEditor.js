import { useCallback, useEffect, useMemo, useState } from 'react';
import useMapLayoutWorker from './useMapLayoutWorker';
import { createRandomSeed, shadeColor } from '../utils/mapEngine.js';
import {
  anchorsEqual,
  clampPoint,
  createHistory,
  pushHistory,
  redoHistory,
  replacePresent,
  toggleWish,
  undoHistory
} from '../utils/mapEditorHistory.js';

function buildRequest(mode, entries, present, subdivision) {
  // Rucna geografija (REQ-SW-594): celije i vlasnici se crtaju kakvi jesu, bez generatora.
  if (present.geography) return { mode: 'fixed', geography: present.geography };
  const layoutEntries = entries.filter((entry) => entry.km2 > 0).map((entry) => ({
    key: entry.key, km2: entry.km2, groupKey: entry.groupKey ?? null
  }));
  if (layoutEntries.length === 0) return null;
  if (mode === 'subdivision') {
    return { mode, ...subdivision, entries: layoutEntries, anchors: present.anchors };
  }
  return { mode: 'continent', seed: present.seed, entries: layoutEntries, anchors: present.anchors, wishes: present.wishes };
}

// Stanje koraka rasporeda: seed, polozaji, zakljucane drzave, zeljeni susedi, rucna geografija (REQ-SW-594),
// boje i istorija za ponisti/ponovi. Granice racuna pozadinski worker.
function useMapLayoutEditor({
  entries, initialColors, initialSeed = null, initialAnchors = {}, initialGeography = null, mode = 'continent', subdivision = null,
  enabled = true
}) {
  const [history, setHistory] = useState(() => createHistory({
    seed: initialSeed ?? createRandomSeed(),
    anchors: initialAnchors,
    locked: [],
    wishes: [],
    colors: initialColors,
    geography: initialGeography
  }));
  const [highlightKey, setHighlightKey] = useState(null);
  const present = history.present;
  const request = useMemo(
    () => (enabled ? buildRequest(mode, entries, present, subdivision) : null),
    [enabled, mode, entries, present, subdivision]
  );
  const { result, error, errorKey, isComputing, requestKey } = useMapLayoutWorker(request);
  const isResultCurrent = Boolean(result && result.requestKey === requestKey);
  // 'ready' tek kad su i dopunjeni položaji u stanju: oni idu u sačuvanu mapu (REQ-SW-1217).
  const isSettled = isResultCurrent && !isComputing && Object.keys(result.anchors).every((key) => present.anchors[key]);
  const hasFailed = Boolean(error) && !isComputing && errorKey === requestKey;

  useEffect(() => {
    if (!isResultCurrent || anchorsEqual(result.anchors, present.anchors)) return;
    setHistory((current) => replacePresent(current, {
      ...current.present,
      anchors: { ...result.anchors, ...current.present.anchors },
      // Položaji koje je dopunio generator nisu izmjena igrača (REQ-SW-1201).
      autoAnchors: {
        ...current.present.autoAnchors,
        ...Object.fromEntries(Object.entries(result.anchors).filter(([key]) => !current.present.anchors[key]))
      }
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, isResultCurrent]);

  const commit = useCallback((update) => setHistory((current) => pushHistory(current, update(current.present))), []);
  const replace = useCallback((update) => setHistory((current) => replacePresent(current, update(current.present))), []);

  const actions = useMemo(() => ({
    beginDrag: () => setHistory((current) => pushHistory(current, { ...current.present })),
    dragAnchor: (key, point) => replace((state) => ({ ...state, anchors: { ...state.anchors, [key]: clampPoint(point) } })),
    swapAnchors: (left, right) => commit((state) => ({
      ...state,
      anchors: { ...state.anchors, [left]: state.anchors[right], [right]: state.anchors[left] }
    })),
    completeSwap: (key, target, startPoint) => replace((state) => ({
      ...state,
      anchors: { ...state.anchors, [key]: state.anchors[target], [target]: startPoint }
    })),
    toggleLock: (key) => commit((state) => ({
      ...state,
      locked: state.locked.includes(key) ? state.locked.filter((entry) => entry !== key) : [...state.locked, key]
    })),
    toggleWish: (left, right) => commit((state) => ({ ...state, wishes: toggleWish(state.wishes, left, right) })),
    setColor: (key, color) => commit((state) => ({ ...state, colors: { ...state.colors, [key]: color } })),
    setGroupColor: (groupKey, color) => commit((state) => {
      const members = entries.filter((entry) => entry.groupKey === groupKey);
      const colors = { ...state.colors, [groupKey]: color };
      members.forEach((member, index) => {
        colors[member.key] = shadeColor(color, index, members.length);
      });
      return { ...state, colors };
    }),
    autoLayout: () => commit((state) => ({
      ...state,
      autoLayoutRuns: (state.autoLayoutRuns ?? 0) + 1,
      anchors: Object.fromEntries(state.locked.filter((key) => state.anchors[key]).map((key) => [key, state.anchors[key]]))
    })),
    newShape: () => commit((state) => ({ ...state, seed: createRandomSeed() })),
    mergeDefaultColors: (defaults) => replace((state) => ({ ...state, colors: { ...defaults, ...state.colors } })),
    // Rucna geografija: zamrzni generisani raspored, potez cetke, preslikaj kljuceve, vrati generator.
    setGeography: (geography) => commit((state) => ({ ...state, geography })),
    remapGeography: (remap) => replace((state) => (state.geography ? { ...state, geography: remap(state.geography) } : state)),
    undo: () => setHistory(undoHistory),
    redo: () => setHistory(redoHistory)
  }), [commit, replace, entries]);

  return {
    state: present,
    result,
    error,
    isComputing,
    isResultCurrent,
    layoutStatus: isSettled ? 'ready' : (hasFailed ? 'failed' : 'computing'),
    actions,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    highlightKey,
    setHighlightKey
  };
}

export default useMapLayoutEditor;
