import { useCallback, useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { invalidateSimulationCache, readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Sazeta karta Sredista (REQ-SW-954, REQ-SW-1405). Zapis mape je najveci zahtjev ekrana, pa krece tek kada je
// `enabled` (poslije reda zadataka) i dijeli isti zapis sa ostalim pregledima mape u istom potezu i sjedištu.
// Dijeljeni zapis nestaje na kraju poteza i poslije isteka, pa ekran čuva posljednju kartu iste partije i sjedišta dok
// nova ne stigne (REQ-SW-1475). Bez toga bi prazan zapis izgledao kao partija bez mape.
function useMapPreview(simulationId, { enabled, seat, turnNumber }) {
  const owner = `${simulationId}:${seat ?? 'gm'}`;
  const key = `${owner}:${turnNumber ?? ''}`;
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    invalidateSimulationCache(simulationId, ['map']);
    setVersion((current) => current + 1);
  }, [simulationId]);

  useEffect(() => {
    if (!enabled) return undefined;
    const shared = version === 0 ? readSharedRecord('map', simulationId, seat) : null;
    if (shared) {
      setResult({ owner, key, record: shared, error: '', isLoading: false });
      return undefined;
    }
    let isActive = true;
    const keep = (previous) => (previous?.owner === owner ? previous.record : null);
    setResult((previous) => ({ owner, key, record: keep(previous), error: previous?.key === key ? previous.error : '', isLoading: true }));
    loadScreenRecord(screenRecords.map(simulationId), { recent: version === 0 })
      .then((record) => {
        writeSharedRecord('map', simulationId, record, seat);
        if (isActive) setResult({ owner, key, record, error: '', isLoading: false });
      })
      .catch((error) => isActive && setResult((previous) => ({ owner, key, record: keep(previous), error: error.message, isLoading: false })));
    return () => { isActive = false; };
  }, [enabled, key, owner, seat, simulationId, version]);

  const record = readSharedRecord('map', simulationId, seat) ?? (result?.owner === owner ? result.record : null)
    ?? readScreenRecord(screenRecords.map(simulationId));
  const current = result?.key === key ? result : null;
  return { record, error: current?.error ?? '', isLoading: current?.isLoading ?? !record, reload };
}

export default useMapPreview;
