import { useCallback, useEffect, useState } from 'react';
import { deleteMap, duplicateMap, fetchMapCatalog } from '../api/mapsApi';
import { sortMapLibrary } from '../utils/mapCatalogUi';

// Podaci kataloga "Scenariji" (REQ-SW-578, REQ-SW-585, REQ-SW-960): ugrađene i moje mape, dupliranje i brisanje.
function useScenarioCatalog() {
  const [maps, setMaps] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setLoading] = useState(true);
  const [isBusy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    return fetchMapCatalog()
      .then((list) => {
        setMaps(sortMapLibrary(list));
        setError('');
      })
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = useCallback(async (action) => {
    setBusy(true);
    try {
      const result = await action();
      await load();
      return result ?? true;
    } catch (actionError) {
      setError(actionError.message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const duplicate = useCallback((map) => run(() => duplicateMap(map.id)), [run]);
  const remove = useCallback((map) => run(() => deleteMap(map.id)), [run]);

  return { maps, error, isLoading, isBusy, reload: load, duplicate, remove };
}

export default useScenarioCatalog;
