import { useCallback, useEffect, useState } from 'react';
import { fetchStateFinances } from '../api/simulationStateFinanceApi';

// Finansije drzave na nivou stranice (REQ-SW-621): zaglavlje (budzet poslije obracuna), navigacija i tab Ekonomija
// dijele jedno ucitavanje; refreshKey (npr. budzet drzave) ponovo ucitava poslije akcije.
function useStateFinances(simulationId, stateId, refreshKey) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setRecord(await fetchStateFinances(simulationId, stateId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    setRecord(null);
  }, [simulationId, stateId]);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  return { record, error, reload };
}

export default useStateFinances;
