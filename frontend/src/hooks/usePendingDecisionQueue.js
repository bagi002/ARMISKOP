import { useCallback, useEffect, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';

// Posle sledeceg poteza otvara red odluka koje AI nije rijesio (REQ-SW-534).
function usePendingDecisionQueue(simulationId) {
  const [queue, setQueue] = useState([]);
  const [error, setError] = useState('');

  const loadQueue = useCallback(async () => {
    if (!simulationId) return;
    try {
      const record = await fetchOpenPendingDecisions(simulationId);
      setQueue(record.pending ?? []);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
      setQueue([]);
    }
  }, [simulationId]);

  useEffect(() => {
    if (!simulationId) return undefined;
    const onAdvanced = (event) => {
      if (Number(event.detail?.simulationId) !== Number(simulationId)) return;
      loadQueue();
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onAdvanced);
    return () => globalThis.removeEventListener(TURN_ADVANCED_EVENT, onAdvanced);
  }, [loadQueue, simulationId]);

  const resolveCurrent = useCallback((decisionId) => {
    setQueue((prev) => prev.filter((entry) => entry.id !== decisionId));
  }, []);

  const dismiss = useCallback(() => setQueue([]), []);

  return { queue, error, resolveCurrent, dismiss, reload: loadQueue };
}

export default usePendingDecisionQueue;
