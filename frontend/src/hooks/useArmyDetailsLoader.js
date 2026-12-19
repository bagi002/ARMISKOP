import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';

// Ucitavanje simulacije i vojske za stranicu konkretne vojske; reload je ponovni pokusaj posle greske (REQ-SW-957).
function useArmyDetailsLoader(simulationId, armyId) {
  const [simulation, setSimulation] = useState(null);
  const [army, setArmy] = useState(null);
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
          fetchSimulationById(simulationId),
          fetchSimulationArmyById(simulationId, armyId)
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
  }, [armyId, simulationId, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { army, error, isLoading, reload, setArmy, setSimulation, simulation };
}

export default useArmyDetailsLoader;
