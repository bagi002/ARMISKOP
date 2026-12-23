import { useCallback, useMemo, useState } from 'react';

const storageKey = (simulationId, playerId) => `armiskop:hidden-tasks:${simulationId}:${playerId}`;

function readHidden(key) {
  try {
    const value = JSON.parse(globalThis.localStorage?.getItem(key) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeHidden(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Bez skladišta savjet ostaje sakriven samo do učitavanja stranice.
  }
}

// Savjeti „Može bolje“ koje je igrač sakrio (REQ-SW-1401), odvojeno po partiji i igraču.
function useHiddenTasks(simulationId, playerId) {
  const key = storageKey(simulationId, playerId);
  const [change, setChange] = useState(null);
  const hidden = useMemo(() => (change?.key === key ? change.value : readHidden(key)), [change, key]);
  const save = useCallback((value) => {
    writeHidden(key, value);
    setChange({ key, value });
  }, [key]);
  const hideTasks = (items, turn) => save({
    ...readHidden(key), ...Object.fromEntries(items.map((item) => [item.key, { turn, severity: item.severity ?? 0 }]))
  });
  return { hidden, hideTasks, restoreTasks: () => save({}) };
}

export default useHiddenTasks;
