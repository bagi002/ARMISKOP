import { useCallback, useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Partija za spisak vojski (REQ-SW-588, REQ-SW-957): učitavanje, greška i ponovni pokušaj za ViewState.
function useSimulationArmies(simulationId) {
  const { record: simulation, setRecord: setSimulation, loadRecord } = useScreenRecord(screenRecords.simulation(simulationId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    loadRecord()
      .then((response) => {
        if (!isActive) return;
        setSimulation(response);
        setError('');
      })
      .catch((loadError) => {
        if (isActive) setError(loadError.message);
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });
    return () => {
      isActive = false;
    };
  }, [attempt, loadRecord, setSimulation]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { simulation, setSimulation, isLoading, error, reload };
}

export default useSimulationArmies;
