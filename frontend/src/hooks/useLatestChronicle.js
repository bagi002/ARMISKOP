import { useCallback, useEffect, useState } from 'react';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { invalidateSimulationCache, readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Posljednje izdanje hronike za "Od proslog poteza" (REQ-SW-954, REQ-SW-1405); dijeli zapis sa automatskim otvaranjem.
function useLatestChronicle(simulationId) {
  const [result, setResult] = useState(() => ({ edition: readScreenRecord(screenRecords.latestChronicle(simulationId))?.edition, isLoading: true, error: '' }));
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => {
    invalidateSimulationCache(simulationId, ['latestChronicle']);
    setVersion((current) => current + 1);
  }, [simulationId]);
  useEffect(() => {
    if (!simulationId) return undefined;
    const cached = version === 0 ? readSharedRecord('latestChronicle', simulationId) : null;
    if (cached) {
      setResult({ edition: cached.edition, isLoading: false, error: '' });
      return undefined;
    }
    let isActive = true;
    setResult((previous) => ({ ...previous, isLoading: true }));
    loadScreenRecord(screenRecords.latestChronicle(simulationId), { recent: version === 0 })
      .then((record) => {
        writeSharedRecord('latestChronicle', simulationId, record);
        if (isActive) setResult({ edition: record.edition, isLoading: false, error: '' });
      })
      .catch((error) => isActive && setResult((previous) => ({ ...previous, isLoading: false, error: error.message })));
    return () => { isActive = false; };
  }, [simulationId, version]);
  return { ...result, reload };
}

export default useLatestChronicle;
