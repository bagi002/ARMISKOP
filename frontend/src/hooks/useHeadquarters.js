import { useCallback, useEffect, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { fetchSimulationWars } from '../api/simulationWarsApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { readCommandSummary } from '../utils/headquartersUi';
import { readSeat } from '../utils/multiplayerSeat';

// Sazetak je obavezan. Spiskovi odluka i ratova daju naslov, drzavu i rok (REQ-SW-954); bez njih ostaju brojevi.
async function loadTasks(simulationId) {
  const [summary, decisions, wars] = await Promise.all([
    fetchCommandSummary(simulationId),
    fetchOpenPendingDecisions(simulationId).then((record) => record.pending).catch(() => null),
    fetchSimulationWars(simulationId).then((snapshot) => snapshot.wars).catch(() => null)
  ]);
  return { ...summary, decisions, warRecords: wars };
}

// Zadaci igraca na Sredistu (REQ-SW-584, REQ-SW-954).
// Osvjezava se posle poteza i posle odgovora na depesu (da broj odluka ne ostane lazan).
function useHeadquarters(simulationId, { withSummary }) {
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const seat = withSummary && simulationId ? readSeat(simulationId) : null;
  const scope = seat ? `${simulationId}:${seat}` : null;

  const reloadSummary = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!scope) return undefined;
    let active = true;
    loadTasks(simulationId)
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

  return { ...readCommandSummary(result, scope, version), reloadSummary };
}

export default useHeadquarters;
