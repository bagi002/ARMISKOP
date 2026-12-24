import { useEffect, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { PREVIEW_DELAY_MS } from '../utils/libraryUi';

const WAITING = Object.freeze({ id: null, record: null, isDone: false });

// Sadašnja karta samo za izabranu sačuvanu partiju (REQ-SW-1460), tek kad se izbor smiri. Partija bez mape ili
// neuspješan zahtjev ne smeta biblioteci: record ostaje null i prikazuje se početna karta scenarija.
function useSavedGameMap(simulationId) {
  const [state, setState] = useState(WAITING);
  useEffect(() => {
    const request = new AbortController();
    const settle = (record) => !request.signal.aborted && setState({ id: simulationId, record, isDone: true });
    const timer = setTimeout(() => {
      fetchSimulationMap(simulationId, { signal: request.signal }).then((record) => settle(record?.map ? record : null)).catch(() => settle(null));
    }, PREVIEW_DELAY_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [simulationId]);
  const own = state.id === simulationId ? state : WAITING;
  return { record: own.record, isLoading: !own.isDone };
}

export default useSavedGameMap;
