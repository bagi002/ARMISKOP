import { useCallback, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord, writeScreenRecord } from '../utils/screenMemory.js';

// Zapis ekrana koji preživljava zatvaranje ekrana (REQ-SW-1420). `record` je odmah posljednji poznat zapis, `loadRecord`
// traži novi, a `setRecord` prima odgovor ili ishod radnje i pamti ga. Prvo učitavanje poslije otvaranja koristi podatak
// koji je upravo stigao; svako sljedeće (ponovni pokušaj, osvježavanje) ide na server.
function useScreenRecord(source) {
  const [state, setState] = useState(() => ({ key: source.key, record: readScreenRecord(source) }));
  const latest = useRef(null);
  const openedKey = useRef(null);
  const record = state.key === source.key ? state.record : readScreenRecord(source);
  latest.current = { source, record };

  const setRecord = useCallback((value) => {
    const { source: current, record: shown } = latest.current;
    if (current.key !== source.key) return;
    const next = (typeof value === 'function' ? value(shown) : value) ?? null;
    latest.current = { source: current, record: next };
    writeScreenRecord(current, next);
    setState({ key: current.key, record: next });
  }, [source.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadRecord = useCallback(() => {
    const recent = openedKey.current !== source.key;
    openedKey.current = source.key;
    return loadScreenRecord(source, { recent });
  }, [source.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { record, setRecord, loadRecord };
}

export default useScreenRecord;
