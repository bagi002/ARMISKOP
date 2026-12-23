import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { buildOwnership } from '../utils/multiplayerOwnershipUi';
import { describeEntryError } from '../utils/partyEntryUi';
import { createRecordPoller } from '../utils/recordPoller';
import { SIMULATION_TIMEOUT_MS } from '../utils/softRefreshUi';
import { clearInFlightGets } from '../api/sharedGetRequest.js';
import { invalidateSimulationCache, writeSharedRecord } from '../utils/simulationSharedCache';

const EMPTY_RECORD = Object.freeze({ simulationId: null, ownership: null, loadError: '', isReloading: true });

// Vlasnistvo partije (REQ-SW-573, REQ-SW-1209): ucitava se na ulasku i na zahtjev (reload). Novi zahtjev zamjenjuje onaj u
// letu, a odgovor druge partije se ne racuna. Posljednje uspjesno vlasnistvo ostaje; prolazni 404 tokom poteza ne smije
// baciti UI u GM. Gresku vidi samo ulaz u partiju, dok vlasnistvo jos nije poznato (REQ-SW-962).
function useSimulationOwnership(simulationId) {
  const [record, setRecord] = useState(EMPTY_RECORD);
  const loader = useRef(null);

  const reload = useCallback(async () => {
    setRecord((previous) => ({ ...previous, isReloading: true }));
    await loader.current?.refresh();
  }, []);

  useEffect(() => {
    const update = (changes) => setRecord((previous) => ({ ...previous, ...changes, isReloading: false }));
    const active = createRecordPoller({
      load: async (signal) => {
        const snapshot = await fetchSimulationById(simulationId, { signal });
        writeSharedRecord('simulation', simulationId, snapshot);
        return buildOwnership(snapshot);
      },
      timeoutMs: SIMULATION_TIMEOUT_MS,
      onData: (ownership) => update({ ownership, loadError: '' }),
      onError: (error) => update({ loadError: describeEntryError(error) })
    });
    loader.current = active;
    setRecord({ ...EMPTY_RECORD, simulationId });
    active.refresh();
    return () => {
      active.stop();
      clearInFlightGets(simulationId);
      invalidateSimulationCache(simulationId);
    };
  }, [simulationId]);

  const { ownership, loadError, isReloading } = record.simulationId === simulationId ? record : EMPTY_RECORD;
  return { ownership, loadError, isReloading, reload };
}

export default useSimulationOwnership;
