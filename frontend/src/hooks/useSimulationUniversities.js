import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationUniversities } from '../api/simulationEducationApi';

// Univerziteti sveta; `reload` ponavlja neuspjelo učitavanje (REQ-SW-1073).
function useSimulationUniversities(simulationId) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ key: '', record: null, error: '' });
  const key = `${simulationId}:${attempt}`;

  useEffect(() => {
    let isActive = true;
    fetchSimulationUniversities(simulationId)
      .then((record) => isActive && setState({ key, record, error: '' }))
      .catch((error) => isActive && setState({ key, record: null, error: error.message }));
    return () => {
      isActive = false;
    };
  }, [simulationId, key]);

  const reload = useCallback(() => setAttempt((current) => current + 1), []);
  return state.key === key ? { record: state.record, error: state.error, reload } : { record: null, error: '', reload };
}

export { useSimulationUniversities };
