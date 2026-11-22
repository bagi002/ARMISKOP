import { useCallback, useEffect, useRef, useState } from 'react';
import { withFetchRetry } from '../utils/fetchRetry.js';

const NOTICE_DURATION_MS = 4000;

// Ucitava zapis (grad, drzava) i izvrsava akcije koje vracaju osvezen zapis, uz kratku potvrdu uspeha.
// Prolazni 404 tokom obracuna poteza se retry-uje; stari zapis ostaje dok novi ne stigne (soft refresh).
function useEconomyRecord(load, reloadKey) {
  const [record, setRecord] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const noticeTimer = useRef(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let isActive = true;
    setLoadError('');
    setActionError('');
    withFetchRetry(() => loadRef.current())
      .then((response) => {
        if (!isActive) return;
        setRecord(response);
        setLoadError('');
      })
      .catch((error) => {
        if (!isActive) return;
        setLoadError(error.message);
      });
    return () => {
      isActive = false;
    };
  }, [reloadKey]);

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
  }, []);

  return { record, loadError, actionError, notice, busyAction, runAction };
}

export default useEconomyRecord;
