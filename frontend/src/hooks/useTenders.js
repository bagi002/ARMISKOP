import { useState } from 'react';
import { awardTender, cancelTender, createTender } from '../api/simulationProcurementApi';
import { useConfirm } from '../components/ui';
import { screenRecords } from '../utils/screenRecords';
import useOwnedRecord from './useOwnedRecord';

const NO_TENDERS = Object.freeze([]);
const IDLE_ACTION = Object.freeze({ busyKey: '', error: '', failedKey: '' });

// Tenderi izabrane drzave: lista, raspisivanje, izbor ponude i otkaz (REQ-SW-287..289, REQ-SW-292).
// REQ-SW-1052: učitavanje (isLoading, loadError) je odvojeno od greške radnje (error, failedKey: koja radnja nije
// uspjela), pa greška raspisivanja stoji uz formu, a greška izbora ili otkaza uz detalj tendera. Otkaz traži potvrdu.
// REQ-SW-1203: lista i stanje radnje pripadaju kupcu koji ih je pokrenuo; poslije promjene kupca se ne vide pod novim.
function useTenders(simulationId, stateId, onChanged) {
  const confirm = useConfirm();
  const owner = `${simulationId}:${stateId || ''}`;
  const { data, isLoading, error: loadError, reload } = useOwnedRecord(screenRecords.tenders(simulationId, stateId || ''));
  const [actions, setActions] = useState({});
  const { busyKey, error, failedKey } = actions[owner] ?? IDLE_ACTION;

  const run = async (key, action) => {
    const setAction = (changes) => setActions((previous) => ({ ...previous, [owner]: { ...IDLE_ACTION, ...changes } }));
    setAction({ busyKey: key });
    try {
      const result = await action();
      await reload();
      if (onChanged) await onChanged();
      setAction({});
      return result ?? true;
    } catch (actionError) {
      setAction({ error: actionError.message, failedKey: key.split(':')[0] });
      return null;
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
    tenders: data ?? NO_TENDERS,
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
