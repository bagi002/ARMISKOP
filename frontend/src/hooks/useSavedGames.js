import { useCallback, useEffect, useState } from 'react';
import { deleteSimulation, fetchSimulations } from '../api/simulationsApi';
import { fetchMapCatalog } from '../api/mapsApi';

// Podaci biblioteke partija (REQ-SW-584, REQ-SW-960): spisak partija i, poslije njega, lagan katalog mapa
// za kartu scenarija izabrane partije. Pad kataloga ne smeta biblioteci: pregled ostaje neutralan.
function useSavedGames() {
  const [simulations, setSimulations] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let isActive = true;
    setLoading(true);
    fetchSimulations()
      .then((list) => {
        if (!isActive) return;
        setSimulations(list);
        setError('');
        fetchMapCatalog().then((maps) => isActive && setCatalog(maps)).catch(() => isActive && setCatalog([]));
      })
      .catch((loadError) => isActive && setError(loadError.message))
      .finally(() => isActive && setLoading(false));
    return () => { isActive = false; };
  }, [version]);

  const remove = useCallback(async (simulationId) => {
    await deleteSimulation(simulationId);
    setSimulations((list) => (list ?? []).filter((simulation) => Number(simulation.id) !== Number(simulationId)));
  }, []);

  return { simulations, catalog, error, setError, isLoading, reload, remove };
}

export default useSavedGames;
