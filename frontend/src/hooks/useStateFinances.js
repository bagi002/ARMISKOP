import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchStateFinances } from '../api/simulationStateFinanceApi';

const PENDING = { record: null, error: '', isLoading: true };

// Zaglavlje i Ekonomija dijele zapis. Pri osvježavanju zadrži zadnji odgovor samo u istoj državi.
function useStateFinances(simulationId, stateId, refreshKey, turnNumber) {
  const scope = `${simulationId}/${stateId}`;
  const [result, setResult] = useState(PENDING);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const id = ++request.current;
    setResult((previous) => ({ ...(previous.scope === scope ? previous : PENDING), scope, isLoading: true }));
    try {
      const record = await fetchStateFinances(simulationId, stateId);
      if (id === request.current) setResult({ scope, record, error: '', isLoading: false });
    } catch (error) {
      if (id !== request.current) return;
      setResult((previous) => ({ ...previous, error: error.message, isLoading: false }));
    }
  }, [scope, simulationId, stateId]);

  useEffect(() => {
    reload();
    return () => { request.current += 1; };
  }, [reload, refreshKey, turnNumber]);

  const updateBudgets = (budgets) => {
    if (!budgets) return;
    setResult((previous) => previous.scope === scope && previous.record
      ? { ...previous, record: { ...previous.record, budgets } } : previous);
  };
  return { ...(result.scope === scope ? result : PENDING), reload, updateBudgets };
}

export default useStateFinances;
