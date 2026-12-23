import { useCallback, useEffect, useRef, useState } from 'react';
import useRetryableRecord from './useRetryableRecord';

const NOTICE_DURATION_MS = 4000;

// Ucitava zapis (grad, drzava) i izvrsava akcije koje vracaju osvezen zapis, uz kratku potvrdu uspeha.
// `source` je iz screenRecords.js, pa se zapis pamti i poslije zatvaranja ekrana (REQ-SW-1420). Prolazni 404 tokom obracuna poteza se retry-uje; stari zapis ostaje dok novi ne stigne (soft refresh).
function useEconomyRecord(source) {
  const reloadKey = source.key;
  const { record, error, isLoading, reload: retry, setRecord } = useRetryableRecord(source, reloadKey, { keepPrevious: true });
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const noticeTimer = useRef(null);

  useEffect(() => setActionError(''), [reloadKey]);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const runAction = useCallback(async (actionKey, request, successMessage = '') => {
    setBusyAction(actionKey);
    setActionError('');
    setNotice('');
    clearTimeout(noticeTimer.current);
    try {
      setRecord(await request());
      if (successMessage) {
        setNotice(successMessage);
        noticeTimer.current = setTimeout(() => setNotice(''), NOTICE_DURATION_MS);
      }
      return true;
    } catch (error) {
      setActionError(error.message);
      return false;
    } finally {
      setBusyAction('');
    }
  }, [setRecord]);

  // Ponovni pokušaj poslije greške učitavanja (REQ-SW-956, REQ-SW-1205); zapis koji već postoji ostaje dok novi ne stigne.
  const reload = useCallback(() => {
    setActionError('');
    retry();
  }, [retry]);

  return { record, loadFailure: error, loadError: error?.message ?? '', actionError, notice, busyAction, runAction, reload, isLoading };
}

export default useEconomyRecord;
