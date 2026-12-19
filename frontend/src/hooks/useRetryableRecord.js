import { useCallback, useEffect, useRef, useState } from 'react';
import { withFetchRetry } from '../utils/fetchRetry.js';

// Učitavanje jednog zapisa sa ponovnim pokušajem (REQ-SW-1205). `key` određuje šta se učitava: odgovor za raniji ključ se
// odbacuje. Greška ostaje dok ponovni pokušaj traje (dugme je zauzeto i čuva fokus), a briše je tek uspjeh. Dok je
// zahtjev u letu, novi pokušaj se ne pokreće. `keepPrevious` pri promjeni ključa zadržava stari zapis do novog.
function useRetryableRecord(load, key, { keepPrevious = false } = {}) {
  const [state, setState] = useState({ key, record: null, error: null, isLoading: true });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  const isInFlight = useRef(false);
  loadRef.current = load;
  // Za novi ključ ne važe ni greška ni (osim uz keepPrevious) zapis prethodnog.
  const forKey = (previous) => (previous.key === key
    ? previous
    : { key, record: keepPrevious ? previous.record : null, error: null, isLoading: true });

  useEffect(() => {
    let isActive = true;
    const finish = (changes) => {
      if (!isActive) return;
      isInFlight.current = false;
      setState((previous) => ({ ...forKey(previous), isLoading: false, ...changes }));
    };
    isInFlight.current = true;
    setState((previous) => ({ ...forKey(previous), isLoading: true }));
    withFetchRetry(() => loadRef.current()).then((record) => finish({ record, error: null }), (error) => finish({ error }));
    return () => {
      isActive = false;
    };
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => {
    if (!isInFlight.current) setAttempt((value) => value + 1);
  }, []);
  const setRecord = useCallback((record) => setState((previous) => ({ ...previous, record })), []);

  const { record, error, isLoading } = forKey(state);
  return { record, error, isLoading, reload, setRecord };
}

export default useRetryableRecord;
