import { useCallback, useEffect, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord, writeScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

const start = (scope, source) => ({ scope, record: readScreenRecord(source), error: '', isLoading: true });

// Zaglavlje i Ekonomija dijele zapis. Pri osvježavanju zadrži zadnji odgovor samo u istoj državi.
function useStateFinances(simulationId, stateId, refreshKey, turnNumber) {
  const scope = `${simulationId}/${stateId}`;
  const source = screenRecords.finances(simulationId, stateId);
  const [result, setResult] = useState(() => start(scope, source));
  const request = useRef(0);
  const opened = useRef(false);

  const load = useCallback(async (recent) => {
    const id = ++request.current;
    setResult((previous) => ({ ...(previous.scope === scope ? previous : start(scope, source)), isLoading: true }));
    try {
      const record = await loadScreenRecord(source, { recent });
      if (id === request.current) setResult({ scope, record, error: '', isLoading: false });
    } catch (error) {
      if (id !== request.current) return;
      setResult((previous) => ({ ...previous, error: error.message, isLoading: false }));
    }
  }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => load(false), [load]);

  useEffect(() => {
    load(!opened.current);
    opened.current = true;
    return () => { request.current += 1; };
  }, [load, refreshKey, turnNumber]);

  const updateBudgets = (budgets) => {
    if (!budgets) return;
    if (result.scope !== scope || !result.record) return;
    const record = { ...result.record, budgets };
    writeScreenRecord(source, record);
    setResult((previous) => (previous.scope === scope ? { ...previous, record } : previous));
  };
  return { ...(result.scope === scope ? result : start(scope, source)), reload, updateBudgets };
}

export default useStateFinances;
