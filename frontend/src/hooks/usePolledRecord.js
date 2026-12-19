import { useCallback, useEffect, useRef, useState } from 'react';
import { describeEntryError } from '../utils/partyEntryUi';

// Podatak ulaza u partiju koji se stalno provjerava (REQ-SW-583, REQ-SW-617, REQ-SW-962). Greška ne briše posljednje
// stanje, a zakašnjeli odgovor ne prepisuje noviji. `fetchRecord` mora biti stabilna funkcija (simulationId) => Promise.
function usePolledRecord(fetchRecord, simulationId, intervalMs) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [isRetrying, setRetrying] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await fetchRecord(simulationId);
      if (request !== latest.current) return;
      setData(next);
      setError('');
    } catch (loadError) {
      if (request === latest.current) setError(describeEntryError(loadError));
    }
  }, [fetchRecord, simulationId]);

  const retry = useCallback(async () => {
    setRetrying(true);
    await load();
    setRetrying(false);
  }, [load]);

  useEffect(() => {
    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      latest.current += 1;
      clearInterval(timer);
    };
  }, [intervalMs, load]);

  return { data, error, isRetrying, retry };
}

export default usePolledRecord;
