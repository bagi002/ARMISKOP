import { useEffect, useState } from 'react';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';

// Ucitavanje simulacije i vojske za stranicu konkretne vojske.
function useArmyDetailsLoader(simulationId, armyId) {
  const [simulation, setSimulation] = useState(null);
  const [army, setArmy] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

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
  }, [armyId, simulationId]);

  return { army, error, isLoading, setArmy, setSimulation, simulation };
}

export default useArmyDetailsLoader;
