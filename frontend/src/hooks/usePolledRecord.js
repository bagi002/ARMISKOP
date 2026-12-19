import { useCallback, useEffect, useRef, useState } from 'react';
import { describeEntryError } from '../utils/partyEntryUi';
import { createRecordPoller } from '../utils/recordPoller';

const EMPTY_RECORD = Object.freeze({ simulationId: null, data: null, error: '' });

// Podatak ulaza u partiju koji se stalno provjerava (REQ-SW-583, REQ-SW-617, REQ-SW-962, REQ-SW-1187). Greška ne briše
// posljednje stanje, a stanje pripada partiji iz koje je stiglo. `fetchRecord` mora biti stabilna funkcija
// (simulationId, { signal }) => Promise.
function usePolledRecord(fetchRecord, simulationId, intervalMs) {
  const [record, setRecord] = useState(EMPTY_RECORD);
  const [isRetrying, setRetrying] = useState(false);
  const poller = useRef(null);

  useEffect(() => {
    const update = (changes) => setRecord((previous) => ({
      ...(previous.simulationId === simulationId ? previous : EMPTY_RECORD), simulationId, ...changes
    }));
    const active = createRecordPoller({
      load: (signal) => fetchRecord(simulationId, { signal }),
      intervalMs,
      onData: (data) => update({ data, error: '' }),
      onError: (error) => update({ error: describeEntryError(error) })
    });
    poller.current = active;
    active.refresh();
    return active.stop;
  }, [fetchRecord, intervalMs, simulationId]);

  // Novo očitavanje odmah; vraća podatak, ili null ako nije uspjelo.
  const refresh = useCallback(async () => (await poller.current?.refresh()) ?? null, []);

  const retry = useCallback(async () => {
    setRetrying(true);
    await refresh();
    setRetrying(false);
  }, [refresh]);

  const { data, error } = record.simulationId === simulationId ? record : EMPTY_RECORD;
  return { data, error, isRetrying, retry, refresh };
}

export default usePolledRecord;
