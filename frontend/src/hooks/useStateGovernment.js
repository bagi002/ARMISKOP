import { useCallback, useEffect, useState } from 'react';
import {
  appointGovernmentMember,
  dismissGovernmentMember,
  reshuffleGovernment
} from '../api/simulationGovernmentApi';
import { announceOpenItemsChanged } from '../utils/dispatchUi';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

// Poruka o imenovanju sa upozorenjem o skoroj penziji (REQ-SW-1182).
function describeAppointmentNotice(engineer, label, appointment) {
  const base = `${engineer.fullName} je imenovan: ${label}.`;
  return appointment?.warning ? `${base} ${appointment.text}` : base;
}

// Vlada drzave (REQ-SW-308): ucitavanje, imenovanje i razresenje sa porukom o ishodu.
function useStateGovernment(simulationId, stateId) {
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.government(simulationId, stateId));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await loadRecord());
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [loadRecord, setRecord]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action, message) => {
    setBusy(true);
    setNotice('');
    try {
      const next = await action();
      setRecord(next);
      setError('');
      setNotice(typeof message === 'function' ? message(next) : message);
      announceOpenItemsChanged(simulationId);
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
      (next) => {
        const retiring = (next?.appointments ?? []).filter(({ warning }) => warning).length;
        return `Potvrđen je novi sastav vlade.${retiring ? ` Novih ministara pred penzijom (do 3 poteza): ${retiring}.` : ''}`;
      }
    ),
    appoint: (post, engineer, label) => run(
      () => appointGovernmentMember(simulationId, stateId, post, engineer.id),
      (next) => describeAppointmentNotice(engineer, label, next?.appointment)
    ),
    dismiss: (post, label) => run(() => dismissGovernmentMember(simulationId, stateId, post), `Funkcija "${label}" je ispraznjena.`)
  };
}

export default useStateGovernment;
