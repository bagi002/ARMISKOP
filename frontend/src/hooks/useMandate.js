import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMandate, saveMandateOption, saveMandateSettings } from '../api/simulationGovernmentApi';

// Mandat funkcije (REQ-SW-379, REQ-SW-380): opcije, zastavica premijera i istorija; izmjene se cuvaju odmah.
function useMandate(simulationId, stateId, post, refreshKey) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const read = useRef(0);

  const load = useCallback(async () => {
    if (writing.current) return;
    const request = ++read.current;
    try {
      const next = await fetchMandate(simulationId, stateId, post);
      if (request !== read.current) return;
      setRecord(next);
      setError('');
    } catch (loadError) {
      if (request === read.current) setError(loadError.message);
    }
  }, [simulationId, stateId, post]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const apply = async (action) => {
    if (writing.current) return false;
    writing.current = true;
    read.current += 1;
    setBusy(true);
    try {
      setRecord(await action());
      setError('');
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  const saveOption = (optionKey, patch) => apply(() => saveMandateOption(simulationId, stateId, post, optionKey, patch));

  return {
    record,
    error,
    busy,
    reload: load,
    saveOption,
    toggleOption: (optionKey, enabled) => saveOption(optionKey, { enabled }),
    saveParams: (optionKey, params) => saveOption(optionKey, { params }),
    setPremierMayTune: (premierMayTune) => apply(() => saveMandateSettings(simulationId, stateId, post, { premierMayTune }))
  };
}

export default useMandate;
