import { useCallback, useEffect, useState } from 'react';
import {
  appointGovernmentMember,
  dismissGovernmentMember,
  fetchStateGovernment,
  reshuffleGovernment
} from '../api/simulationGovernmentApi';

// Vlada drzave (REQ-SW-308): ucitavanje, imenovanje i razresenje sa porukom o ishodu.
function useStateGovernment(simulationId, stateId) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await fetchStateGovernment(simulationId, stateId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action, message) => {
    setBusy(true);
    setNotice('');
    try {
      setRecord(await action());
      setError('');
      setNotice(message);
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    record,
    error,
    notice,
    busy,
    reload: load,
    reshuffle: (assignments) => run(
      () => reshuffleGovernment(simulationId, stateId, assignments),
      'Potvrđen je novi sastav vlade.'
    ),
    appoint: (post, engineer, label) => run(
      () => appointGovernmentMember(simulationId, stateId, post, engineer.id),
      `${engineer.fullName} je imenovan: ${label}.`
    ),
    dismiss: (post, label) => run(() => dismissGovernmentMember(simulationId, stateId, post), `Funkcija "${label}" je ispraznjena.`)
  };
}

export default useStateGovernment;
