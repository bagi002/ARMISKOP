import { useCallback, useEffect, useState } from 'react';
import { awardTender, cancelTender, createTender, fetchTenders } from '../api/simulationProcurementApi';
import { useConfirm } from '../components/ui';

// Tenderi izabrane drzave: lista, raspisivanje, izbor ponude i otkaz (REQ-SW-287..289, REQ-SW-292).
// REQ-SW-1052: učitavanje (isLoading, loadError) je odvojeno od greške radnje (error, failedKey: koja radnja nije
// uspjela), pa greška raspisivanja stoji uz formu, a greška izbora ili otkaza uz detalj tendera. Otkaz traži potvrdu.
function useTenders(simulationId, stateId, onChanged) {
  const confirm = useConfirm();
  const [tenders, setTenders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [failedKey, setFailedKey] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      setLoadError('');
      setTenders((await fetchTenders(simulationId, stateId ? { stateId } : {})) ?? []);
    } catch (fetchError) {
      setLoadError(fetchError.message);
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const run = async (key, action) => {
    setBusyKey(key);
    setError('');
    setFailedKey('');
    try {
      const result = await action();
      await reload();
      if (onChanged) await onChanged();
      return result ?? true;
    } catch (actionError) {
      setError(actionError.message);
      setFailedKey(key.split(':')[0]);
      return null;
    } finally {
      setBusyKey('');
    }
  };

  const cancel = async (tenderId) => {
    const confirmed = await confirm({
      title: `Otkazati tender #${tenderId}?`,
      message: 'Ponude kompanija se odbacuju i ugovor se ne potpisuje. Novi tender za istu kategoriju možeš raspisati odmah.',
      confirmLabel: 'Otkaži tender',
      cancelLabel: 'Zadrži tender',
      tone: 'red'
    });
    return confirmed ? run(`cancel:${tenderId}`, () => cancelTender(simulationId, tenderId)) : null;
  };

  return {
    tenders,
    isLoading,
    loadError,
    error,
    failedKey,
    busyKey,
    reload,
    create: (payload) => run('create', () => createTender(simulationId, payload)),
    award: (tenderId, bidId) => run(`award:${bidId}`, () => awardTender(simulationId, tenderId, bidId)),
    cancel
  };
}

export default useTenders;
