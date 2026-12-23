import { useCallback, useEffect, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';

const startRecord = (source) => ({ key: source.key, data: readScreenRecord(source), isLoading: true, error: '' });

// Podatak vezan za vlasnika (izvor iz screenRecords.js, npr. partija i kupac) koji ga je učitao (REQ-SW-1203). Poslije
// promjene vlasnika tuđi podatak se ne vraća ni dok novi ne stigne, a važi samo odgovor na posljednji zahtjev. Isti
// vlasnik odmah vidi posljednji poznat podatak (REQ-SW-1420). `reload` je stabilan i uvijek učitava trenutnog vlasnika,
// pa ga smije pozvati i radnja započeta prije promjene. `refreshKey` traži novo učitavanje.
function useOwnedRecord(source, refreshKey) {
  const { key } = source;
  const [record, setRecord] = useState(() => startRecord(source));
  const target = useRef(null);
  const lastRequest = useRef(0);
  const isOpened = useRef(false);
  target.current = source;

  const request = useCallback(async (recent) => {
    const owner = target.current;
    lastRequest.current += 1;
    const current = lastRequest.current;
    const apply = (changes) => {
      if (current !== lastRequest.current) return;
      setRecord((previous) => ({ ...(previous.key === owner.key ? previous : startRecord(owner)), ...changes }));
    };
    apply({ isLoading: true, error: '' });
    try {
      apply({ data: await loadScreenRecord(owner, { recent }), isLoading: false });
    } catch (error) {
      apply({ error: error.message, isLoading: false });
    }
  }, []);
  const reload = useCallback(() => request(false), [request]);

  useEffect(() => {
    request(!isOpened.current);
    isOpened.current = true;
  }, [key, refreshKey, request]);

  const { data, isLoading, error } = record.key === key ? record : startRecord(source);
  return { data, isLoading, error, reload };
}

export default useOwnedRecord;
