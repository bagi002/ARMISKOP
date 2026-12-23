import { useCallback, useEffect, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

const EMPTY = Object.freeze({ map: null, states: [], units: [], cities: [], airBases: [] });

const describe = (record) => (record?.map?.landCells ? { status: 'ready', record, error: '' } : { status: 'none', record: EMPTY, error: '' });

// Karta partije na stranici vojske (REQ-SW-1361). Poslije svake izmjene vojske jedinice se tiho osvježavaju, a
// posljednja učitana karta ostaje na ekranu; partija bez mape i greška ne zaustavljaju ostatak ekrana.
function useArmyMapRecord(simulationId, army) {
  const [state, setState] = useState(() => {
    const known = readScreenRecord(screenRecords.map(simulationId));
    return known ? describe(known) : { status: 'loading', record: EMPTY, error: '' };
  });
  const request = useRef(0);
  const load = useCallback(() => {
    const id = request.current + 1;
    request.current = id;
    loadScreenRecord(screenRecords.map(simulationId), { recent: id === 1 })
      .then((record) => {
        if (request.current === id) setState(describe(record));
      })
      .catch((error) => {
        if (request.current === id) setState((current) => ({ ...current, status: current.record.map ? 'ready' : 'error', error: error.message }));
      });
  }, [simulationId]);

  useEffect(() => {
    load();
    return () => { request.current += 1; };
  }, [army, load]);

  const setUnits = useCallback((units) => setState((current) => ({ ...current, record: { ...current.record, units } })), []);
  return { ...state, reload: load, setUnits };
}

export default useArmyMapRecord;
