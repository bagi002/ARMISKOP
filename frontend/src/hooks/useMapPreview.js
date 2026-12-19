import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { createTimedRecordCache } from '../utils/timedRecordCache';

// Sazeta karta Sredista (REQ-SW-954). Zapis mape je najveci zahtjev ekrana, pa krece tek kada je `enabled`
// (poslije reda zadataka), a povratak na Srediste u roku od minute koristi vec ucitan zapis.
const cache = createTimedRecordCache(60_000);

function useMapPreview(simulationId, { enabled, seat, turnNumber }) {
  const key = `${simulationId}:${seat ?? 'gm'}:${turnNumber ?? ''}`;
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!enabled || cache.isFresh(key)) return undefined;
    let isActive = true;
    setResult((previous) => (previous?.key === key ? { ...previous, isLoading: true } : null));
    fetchSimulationMap(simulationId)
      .then((record) => {
        cache.write(key, record);
        if (isActive) setResult({ key, error: '', isLoading: false });
      })
      .catch((error) => isActive && setResult({ key, error: error.message, isLoading: false }));
    return () => { isActive = false; };
  }, [enabled, key, simulationId, version]);

  const current = result?.key === key ? result : null;
  const record = cache.read(key);
  return { record, error: current?.error ?? '', isLoading: current ? current.isLoading : !record, reload };
}

export default useMapPreview;
