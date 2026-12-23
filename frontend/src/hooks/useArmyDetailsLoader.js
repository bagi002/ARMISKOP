import { useCallback, useEffect, useState } from 'react';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Ucitavanje simulacije i vojske za stranicu konkretne vojske; reload je ponovni pokusaj posle greske (REQ-SW-957).
function useArmyDetailsLoader(simulationId, armyId) {
  const { record: simulation, setRecord: setSimulation, loadRecord: loadSimulation } = useScreenRecord(screenRecords.simulation(simulationId));
  const { record: army, setRecord: setArmy, loadRecord: loadArmy } = useScreenRecord(screenRecords.army(simulationId, armyId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setError('');

    async function loadArmyDetails() {
      try {
        const [simulationResponse, armyResponse] = await Promise.all([
          loadSimulation(),
          loadArmy()
        ]);

        if (!isActive) {
          return;
        }

        setSimulation(simulationResponse);
        setArmy(armyResponse);
        setError('');
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadArmyDetails();
    return () => {
      isActive = false;
    };
  }, [attempt, loadArmy, loadSimulation, setArmy, setSimulation]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { army, error, isLoading, reload, setArmy, setSimulation, simulation };
}

export default useArmyDetailsLoader;
