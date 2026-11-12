import { useCallback, useEffect, useState } from 'react';
import { fetchMandate, saveMandateOption, saveMandateSettings } from '../api/simulationGovernmentApi';

// Mandat funkcije (REQ-SW-379, REQ-SW-380): opcije, zastavica premijera i istorija; izmjene se cuvaju odmah.
function useMandate(simulationId, stateId, post, refreshKey) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await fetchMandate(simulationId, stateId, post));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId, post]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const apply = async (action) => {
    setBusy(true);
    try {
      setRecord(await action());
      setError('');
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
    busy,
    reload: load,
    toggleOption: (optionKey, enabled) => apply(() => saveMandateOption(simulationId, stateId, post, optionKey, { enabled })),
    saveParams: (optionKey, params) => apply(() => saveMandateOption(simulationId, stateId, post, optionKey, { params })),
    setPremierMayTune: (premierMayTune) => apply(() => saveMandateSettings(simulationId, stateId, post, { premierMayTune }))
  };
}

export default useMandate;
