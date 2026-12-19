import { useCallback, useEffect, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { buildDispatchFeed, readCommandSummary } from '../utils/headquartersUi';
import { readSeat } from '../utils/multiplayerSeat';

// Podaci Staba (REQ-SW-584): otvorene stavke igraca i depese posljednjeg poteza.
// Osvjezava se posle poteza i posle odgovora na depesu (da broj odluka ne ostane lazan).
function useHeadquarters(simulationId, { withSummary }) {
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const [feed, setFeed] = useState([]);
  const seat = withSummary && simulationId ? readSeat(simulationId) : null;
  const scope = seat ? `${simulationId}:${seat}` : null;

  const reloadSummary = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!scope) return undefined;
    let active = true;
    fetchCommandSummary(simulationId)
      .then((summary) => {
        if (active) setResult({ scope, version, summary, error: '' });
      })
      .catch((error) => {
        if (!active) return;
        const accessDenied = error?.status === 400 || error?.status === 403;
        setResult((previous) => ({
          scope,
          version,
          summary: !accessDenied && previous?.scope === scope ? previous.summary : null,
          error: error?.message || 'Otvorene stavke trenutno nisu dostupne.'
        }));
      });
    return () => { active = false; };
  }, [scope, simulationId, version]);

  useEffect(() => {
    if (!scope) return undefined;
    const onRefresh = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) reloadSummary();
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onRefresh);
    globalThis.addEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    return () => {
      globalThis.removeEventListener(TURN_ADVANCED_EVENT, onRefresh);
      globalThis.removeEventListener(OPEN_ITEMS_CHANGED_EVENT, onRefresh);
    };
  }, [reloadSummary, scope, simulationId]);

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

  return { ...readCommandSummary(result, scope, version), feed, reloadSummary };
}

export default useHeadquarters;
