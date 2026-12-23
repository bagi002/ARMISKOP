import { useCallback, useEffect, useState } from 'react';
import { withFetchRetry } from '../utils/fetchRetry.js';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

// Zapis partije za Srediste; neuspjeh ne brise vec ucitanu partiju, a povratak odmah vidi posljednji zapis (REQ-SW-1420).
function useSimulationRecord(simulationId) {
  const [record, setRecord] = useState(() => ({ simulation: readScreenRecord(screenRecords.simulation(simulationId)), isLoading: true, error: '' }));
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useEffect(() => {
    let isActive = true;
    setRecord((previous) => ({
      simulation: Number(previous.simulation?.id) === Number(simulationId) ? previous.simulation : readScreenRecord(screenRecords.simulation(simulationId)), isLoading: true, error: previous.error
    }));
    withFetchRetry(() => loadScreenRecord(screenRecords.simulation(simulationId), { recent: version === 0 }))
      .then((simulation) => isActive && setRecord({ simulation, isLoading: false, error: '' }))
      .catch((error) => isActive && setRecord((previous) => ({
        simulation: previous.simulation, isLoading: false, error: previous.simulation ? '' : error.message
      })));
    return () => { isActive = false; };
  }, [simulationId, version]);
  return { ...record, reload };
}

export default useSimulationRecord;
