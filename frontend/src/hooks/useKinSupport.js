import { useCallback, useEffect, useState } from 'react';
import { fetchKinSupport, sendKinSupport } from '../api/simulationKinSupportApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import useActionToasts from './useActionToasts';

// Podaci i radnje Sunarodnika (REQ-SW-649, REQ-SW-650). `enabled: false` ne traži zapis tuđe države (REQ-SW-1364).
function useKinSupport(simulationId, stateId, { enabled = true } = {}) {
  const access = useMultiplayer();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useActionToasts({ notice, error: record ? error : '' });

  const load = useCallback(async () => {
    try {
      setRecord(await fetchKinSupport(simulationId, stateId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    setRecord(null);
    setError('');
    if (enabled) load();
  }, [enabled, load]);

  const act = async (action, body, message) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await sendKinSupport(simulationId, stateId, action, body);
      // Nova vlada u egzilu je odmah medju drzavama igraca.
      if (action === 'government' || action === 'uprising') await access?.reloadOwnership?.();
      await load();
      // Poruka moze zavisiti od ishoda (zahtjev stvorenoj drzavi, REQ-SW-914).
      setNotice(typeof message === 'function' ? message(result) : message);
      return result;
    } catch (actionError) {
      setError(actionError.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { record, error, busy, act, reload: load };
}

export default useKinSupport;
