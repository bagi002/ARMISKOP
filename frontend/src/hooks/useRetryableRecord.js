import { useCallback, useEffect, useRef, useState } from 'react';
import { withFetchRetry } from '../utils/fetchRetry.js';
import { loadScreenRecord, readScreenRecord, writeScreenRecord } from '../utils/screenMemory.js';

// Učitavanje jednog zapisa sa ponovnim pokušajem (REQ-SW-1205). `key` određuje šta se učitava: odgovor za raniji ključ se
// odbacuje. Greška ostaje dok ponovni pokušaj traje (dugme je zauzeto i čuva fokus), a briše je tek uspjeh. Dok je
// zahtjev u letu, novi pokušaj se ne pokreće. `keepPrevious` pri promjeni ključa zadržava stari zapis do novog.
// `load` je funkcija ili izvor iz screenRecords.js: tada je zapis odmah posljednji poznat, a novi stiže u pozadini (REQ-SW-1420).
function useRetryableRecord(load, givenKey, { keepPrevious = false } = {}) {
  const source = typeof load === 'function' ? null : load;
  const key = source ? source.key : givenKey;
  const [state, setState] = useState(() => ({ key, record: readScreenRecord(source), error: null, isLoading: true }));
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  const isInFlight = useRef(false);
  loadRef.current = load;
  // Za novi ključ ne važe ni greška ni (osim uz keepPrevious) zapis prethodnog.
  const forKey = (previous) => (previous.key === key
    ? previous
    : { key, record: readScreenRecord(source) ?? (keepPrevious ? previous.record : null), error: null, isLoading: true });

  useEffect(() => {
    let isActive = true;
    const finish = (changes) => {
      if (!isActive) return;
      isInFlight.current = false;
      setState((previous) => ({ ...forKey(previous), isLoading: false, ...changes }));
    };
    isInFlight.current = true;
    setState((previous) => ({ ...forKey(previous), isLoading: true }));
    withFetchRetry(() => (source ? loadScreenRecord(source, { recent: attempt === 0 }) : loadRef.current()))
      .then((record) => finish({ record, error: null }), (error) => finish({ error }));
    return () => {
      isActive = false;
    };
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => {
    if (!isInFlight.current) setAttempt((value) => value + 1);
  }, []);
  const setRecord = useCallback((record) => {
    if (typeof loadRef.current !== 'function') writeScreenRecord(loadRef.current, record);
    setState((previous) => ({ ...previous, record }));
  }, []);

  const { record, error, isLoading } = forKey(state);
  return { record, error, isLoading, reload, setRecord };
}

export default useRetryableRecord;
