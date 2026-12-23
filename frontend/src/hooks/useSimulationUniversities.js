import { useCallback, useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Univerziteti sveta; `reload` ponavlja neuspjelo učitavanje (REQ-SW-1073).
function useSimulationUniversities(simulationId) {
  const [attempt, setAttempt] = useState(0);
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.universities(simulationId));
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    setError('');
    loadRecord()
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [attempt, loadRecord, setRecord]);

  const reload = useCallback(() => setAttempt((current) => current + 1), []);
  return { record, error, reload };
}

export { useSimulationUniversities };
