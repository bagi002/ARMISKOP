import { useCallback, useEffect, useState } from 'react';
import { awardTender, cancelTender, createTender, fetchTenders } from '../api/simulationProcurementApi';

// Tenderi izabrane drzave: lista, raspisivanje, izbor ponude i otkaz (REQ-SW-287..289, REQ-SW-292).
function useTenders(simulationId, stateId, onChanged) {
  const [tenders, setTenders] = useState([]);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const reload = useCallback(async () => {
    try {
      setError('');
      setTenders((await fetchTenders(simulationId, stateId ? { stateId } : {})) ?? []);
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const run = async (key, action) => {
    setBusyKey(key);
    setError('');
    try {
      const result = await action();
      await reload();
      if (onChanged) await onChanged();
      return result ?? true;
    } catch (actionError) {
      setError(actionError.message);
      return null;
    } finally {
      setBusyKey('');
    }
  };

  return {
    tenders,
    error,
    busyKey,
    reload,
    create: (payload) => run('create', () => createTender(simulationId, payload)),
    award: (tenderId, bidId) => run(`award:${bidId}`, () => awardTender(simulationId, tenderId, bidId)),
    cancel: (tenderId) => run(`cancel:${tenderId}`, () => cancelTender(simulationId, tenderId))
  };
}

export default useTenders;
