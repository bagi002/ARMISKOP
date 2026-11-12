import { useEffect, useState } from 'react';
import { fetchSimulationEngineer, fetchSimulationEngineers } from '../api/simulationEducationApi';

function useSimulationEngineers(simulationId) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    setRecord(null);
    setError('');
    fetchSimulationEngineers(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  return { record, error };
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
