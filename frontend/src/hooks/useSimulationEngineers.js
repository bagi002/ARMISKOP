import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationEngineer } from '../api/simulationEducationApi';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Imenik inženjera; `reload` ponavlja neuspjelo učitavanje (REQ-SW-1073).
function useSimulationEngineers(simulationId) {
  const [attempt, setAttempt] = useState(0);
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.engineers(simulationId));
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

// Detalj inzenjera (doprinos fabrici i projekcija nivoa); prazan id ne ucitava nista.
function useEngineerDetail(simulationId, engineerId) {
  const [state, setState] = useState({ engineerId: '', engineer: null, error: '' });

  useEffect(() => {
    if (!engineerId) return undefined;
    let isActive = true;
    fetchSimulationEngineer(simulationId, engineerId)
      .then((response) => isActive && setState({ engineerId, engineer: response.engineer, error: '' }))
      .catch((loadError) => isActive && setState({ engineerId, engineer: null, error: loadError.message }));
    return () => {
      isActive = false;
    };
  }, [simulationId, engineerId]);

  const isCurrent = state.engineerId === engineerId;
  return {
    engineer: isCurrent ? state.engineer : null,
    error: isCurrent ? state.error : '',
    isLoading: Boolean(engineerId) && !isCurrent
  };
}

export { useEngineerDetail, useSimulationEngineers };
