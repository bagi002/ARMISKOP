import { useCallback, useEffect, useRef, useState } from 'react';

const emptyRecord = (key) => ({ key, data: null, isLoading: true, error: '' });

// Podatak vezan za vlasnika (`key`, npr. partija i kupac) koji ga je učitao (REQ-SW-1203). Poslije promjene vlasnika
// stari podatak se ne vraća ni dok novi ne stigne, a važi samo odgovor na posljednji zahtjev. `reload` je stabilan i
// uvijek učitava trenutnog vlasnika, pa ga smije pozvati i radnja započeta prije promjene. `refreshKey` traži novo učitavanje.
function useOwnedRecord(load, key, refreshKey) {
  const [record, setRecord] = useState(() => emptyRecord(key));
  const target = useRef(null);
  const lastRequest = useRef(0);
  target.current = { key, load };

  const reload = useCallback(async () => {
    const owner = target.current;
    lastRequest.current += 1;
    const request = lastRequest.current;
    const apply = (changes) => {
      if (request !== lastRequest.current) return;
      setRecord((previous) => ({ ...(previous.key === owner.key ? previous : emptyRecord(owner.key)), ...changes }));
    };
    apply({ isLoading: true, error: '' });
    try {
      apply({ data: await owner.load(), isLoading: false });
    } catch (error) {
      apply({ error: error.message, isLoading: false });
    }
  }, []);

  useEffect(() => {
    reload();
  }, [key, refreshKey, reload]);

  const { data, isLoading, error } = record.key === key ? record : emptyRecord(key);
  return { data, isLoading, error, reload };
}

export default useOwnedRecord;
