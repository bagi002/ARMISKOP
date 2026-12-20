import { useCallback, useEffect, useState } from 'react';
import { fetchStatePendingDecisions } from '../api/simulationGovernmentApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import useRelationsRefresh from './useRelationsRefresh';

function useConfederationDemands(simulationId, stateId, enabled) {
  const { status } = useMultiplayer();
  const [request, setRequest] = useState(0);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(enabled);
  const reload = useCallback(() => setRequest((current) => current + 1), []);
  useRelationsRefresh(simulationId, status?.turnNumber, reload);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchStatePendingDecisions(simulationId, stateId, { signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setRecord(next);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled, request, simulationId, stateId]);

  return { record: enabled ? record : null, setRecord, error, loading, reload };
}

export default useConfederationDemands;
