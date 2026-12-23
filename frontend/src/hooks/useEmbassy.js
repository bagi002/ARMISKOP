import { useCallback, useEffect, useState } from 'react';
import { sendEmbassyAction } from '../api/simulationEmbassyApi';
import { screenRecords } from '../utils/screenRecords';
import useActionToasts from './useActionToasts';
import useScreenRecord from './useScreenRecord';

function useEmbassy(simulationId, stateId, hostId) {
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.embassy(simulationId, stateId, hostId));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useActionToasts({ notice, error: record ? error : '' });

  const load = useCallback(() => loadRecord()
    .then(setRecord).catch((loadError) => setError(loadError.message)), [loadRecord, setRecord]);

  useEffect(() => {
    setError('');
    load();
  }, [load]);

  const act = async (action, body, message) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setRecord(await sendEmbassyAction(simulationId, stateId, hostId, action, body));
      setNotice(message);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy(false);
    }
  };

  return { record, error, busy, act };
}

export default useEmbassy;
