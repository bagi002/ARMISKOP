import { useCallback, useEffect, useState } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import { screenRecords } from '../utils/screenRecords';
import useRelationsRefresh from './useRelationsRefresh';
import useScreenRecord from './useScreenRecord';

function useConfederationDemands(simulationId, stateId, enabled) {
  const { status } = useMultiplayer();
  const [request, setRequest] = useState(0);
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.pendingDecisions(simulationId, stateId));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(enabled);
  const reload = useCallback(() => setRequest((current) => current + 1), []);
  useRelationsRefresh(simulationId, status?.turnNumber, reload);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    loadRecord()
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
  }, [enabled, loadRecord, request, setRecord]);

  return { record: enabled ? record : null, setRecord, error, loading, reload };
}

export default useConfederationDemands;
