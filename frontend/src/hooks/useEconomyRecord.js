import { useCallback, useEffect, useRef, useState } from 'react';

const NOTICE_DURATION_MS = 4000;

// Ucitava zapis (grad, drzava) i izvrsava akcije koje vracaju osvezen zapis, uz kratku potvrdu uspeha.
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
    setRecord(null);
    setLoadError('');
    setActionError('');
    loadRef.current()
      .then((response) => isActive && setRecord(response))
      .catch((error) => isActive && setLoadError(error.message));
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
