import { useCallback, useEffect, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { buildDispatchFeed } from '../utils/headquartersUi';
import { readSeat } from '../utils/multiplayerSeat';

// Podaci Staba (REQ-SW-584): otvorene stavke igraca i depese posljednjeg poteza.
// Osvjezava se posle poteza i posle odgovora na depesu (da broj odluka ne ostane lazan).
function useHeadquarters(simulationId, { withSummary }) {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [feed, setFeed] = useState([]);

  const reloadSummary = useCallback(async () => {
    if (!simulationId || !withSummary || !readSeat(simulationId)) return;
    try {
      const data = await fetchCommandSummary(simulationId);
      setSummary(data);
      setSummaryError('');
    } catch (error) {
      if (error?.status === 403 || error?.status === 400) {
        setSummary(null);
        setSummaryError('');
        return;
      }
      setSummaryError(error.message);
    }
  }, [simulationId, withSummary]);

  useEffect(() => {
    setSummary(null);
    setSummaryError('');
    reloadSummary();
  }, [reloadSummary]);

  useEffect(() => {
    if (!simulationId || !withSummary) return undefined;
    const onRefresh = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) reloadSummary();
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onRefresh);
    globalThis.addEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    return () => {
      globalThis.removeEventListener(TURN_ADVANCED_EVENT, onRefresh);
      globalThis.removeEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    };
  }, [reloadSummary, simulationId, withSummary]);

  useEffect(() => {
    if (!simulationId) return undefined;
    let isActive = true;
    fetchLatestChronicle(simulationId)
      .then((edition) => {
        if (isActive) setFeed(buildDispatchFeed(edition));
      })
      .catch(() => null);
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  return { summary, summaryError, feed, reloadSummary };
}

export default useHeadquarters;
