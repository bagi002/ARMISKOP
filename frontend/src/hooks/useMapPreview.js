import { useCallback, useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { invalidateSimulationCache, readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Sazeta karta Sredista (REQ-SW-954, REQ-SW-1405). Zapis mape je najveci zahtjev ekrana, pa krece tek kada je
// `enabled` (poslije reda zadataka) i dijeli isti zapis sa ostalim pregledima mape u istom potezu i sjedištu.
function useMapPreview(simulationId, { enabled, seat, turnNumber }) {
  const key = `${simulationId}:${seat ?? 'gm'}:${turnNumber ?? ''}`;
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    invalidateSimulationCache(simulationId, ['map']);
    setVersion((current) => current + 1);
  }, [simulationId]);

  const cached = readSharedRecord('map', simulationId, seat);

  useEffect(() => {
    if (!enabled) return undefined;
    if (version === 0 && readSharedRecord('map', simulationId, seat)) return undefined;
    let isActive = true;
    setResult((previous) => (previous?.key === key ? { ...previous, isLoading: true } : null));
    loadScreenRecord(screenRecords.map(simulationId), { recent: version === 0 })
      .then((record) => {
        writeSharedRecord('map', simulationId, record, seat);
        if (isActive) setResult({ key, error: '', isLoading: false });
      })
      .catch((error) => isActive && setResult({ key, error: error.message, isLoading: false }));
    return () => { isActive = false; };
  }, [enabled, key, seat, simulationId, version]);

  const current = result?.key === key ? result : null;
  const record = readSharedRecord('map', simulationId, seat) ?? cached ?? readScreenRecord(screenRecords.map(simulationId));
  return { record, error: current?.error ?? '', isLoading: current ? current.isLoading : !record, reload };
}

export default useMapPreview;
