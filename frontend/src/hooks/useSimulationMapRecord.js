import { useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Ucitava mapu simulacije; status 'none' znaci da simulacija nema mapu. Dijeli zapis po (partija, sjedište) (#924).
function useSimulationMapRecord(simulationId) {
  const [state, setState] = useState(() => {
    const cached = readSharedRecord('map', simulationId) ?? readScreenRecord(screenRecords.map(simulationId));
    return cached ? { status: cached.map ? 'ready' : 'none', record: cached, error: '' } : { status: 'loading', record: null, error: '' };
  });

  useEffect(() => {
    const cached = readSharedRecord('map', simulationId);
    if (cached) {
      setState({ status: cached.map ? 'ready' : 'none', record: cached, error: '' });
      return undefined;
    }
    let isActive = true;
    const known = readScreenRecord(screenRecords.map(simulationId));
    setState(known ? { status: known.map ? 'ready' : 'none', record: known, error: '' } : { status: 'loading', record: null, error: '' });
    loadScreenRecord(screenRecords.map(simulationId), { recent: true })
      .then((record) => {
        writeSharedRecord('map', simulationId, record);
        if (isActive) setState({ status: record.map ? 'ready' : 'none', record, error: '' });
      })
      .catch((error) => isActive && setState({ status: 'error', record: null, error: error.message }));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  return state;
}

export default useSimulationMapRecord;
