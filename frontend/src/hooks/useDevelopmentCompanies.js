import { useCallback, useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Razvojne kompanije svijeta; `reload` ponavlja neuspjelo učitavanje (REQ-SW-1744).
function useDevelopmentCompanies(simulationId) {
  const [attempt, setAttempt] = useState(0);
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.developmentCompanies(simulationId));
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

export default useDevelopmentCompanies;
