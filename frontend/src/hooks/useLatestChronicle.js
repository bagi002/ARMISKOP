import { useCallback, useEffect, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';

// Posljednje izdanje hronike za "Od proslog poteza" (REQ-SW-954); greska nije isto sto i potez bez vijesti.
function useLatestChronicle(simulationId) {
  const [result, setResult] = useState({ edition: undefined, isLoading: true, error: '' });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useEffect(() => {
    if (!simulationId) return undefined;
    let isActive = true;
    setResult((previous) => ({ ...previous, isLoading: true }));
    fetchLatestChronicle(simulationId)
      .then((edition) => isActive && setResult({ edition: edition ?? null, isLoading: false, error: '' }))
      .catch((error) => isActive && setResult((previous) => ({ ...previous, isLoading: false, error: error.message })));
    return () => { isActive = false; };
  }, [simulationId, version]);
  return { ...result, reload };
}

export default useLatestChronicle;
