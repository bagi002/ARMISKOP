import { useCallback, useEffect, useState } from 'react';
import { fetchContracts } from '../api/simulationProcurementApi';

// Ugovori jedne vojske (REQ-SW-180); reloadKey osvezava listu kada se vojska ponovo ucita (npr. posle potpisa).
function useArmyContracts(simulationId, armyId, reloadKey) {
  const [contracts, setContracts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setError('');
      setContracts((await fetchContracts(simulationId, { armyId })) ?? []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, armyId]);

  useEffect(() => {
    reload();
  }, [reload, reloadKey]);

  return { contracts, isLoading, error, reload };
}

export default useArmyContracts;
