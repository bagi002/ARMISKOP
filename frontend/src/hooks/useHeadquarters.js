import { useCallback, useEffect, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { fetchSimulationWars } from '../api/simulationWarsApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { readCommandSummary } from '../utils/headquartersUi';
import { readSeat } from '../utils/multiplayerSeat';
import { SIMULATION_CHANGED_EVENT } from '../utils/simulationChangeEvents';

const REFRESH_EVENTS = [TURN_ADVANCED_EVENT, OPEN_ITEMS_CHANGED_EVENT, SIMULATION_CHANGED_EVENT];

// Sazetak sa spiskom stavki je obavezan. Spiskovi odluka i ratova dodaju posljedicu i drzave (REQ-SW-1401).
async function loadTasks(simulationId, withLists) {
  if (!withLists) return fetchCommandSummary(simulationId);
  const [summary, decisions, wars] = await Promise.all([
    fetchCommandSummary(simulationId),
    fetchOpenPendingDecisions(simulationId).then((record) => record.pending).catch(() => null),
    fetchSimulationWars(simulationId).then((snapshot) => snapshot.wars).catch(() => null)
  ]);
  return { ...summary, decisions, warRecords: wars };
}

// Zadaci igraca na Sredistu (REQ-SW-584, REQ-SW-954).
// Osvjezava se posle poteza, odgovora na depesu i svake uspjesne radnje igraca, pa rijesena stavka nestaje bez ucitavanja
// stranice. refreshKey: promjena koju javlja stanje partije (npr. nov predlog drugog igraca).
function useHeadquarters(simulationId, { withSummary, withLists = true, refreshKey = '' }) {
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const seat = withSummary && simulationId ? readSeat(simulationId) : null;
  const scope = seat ? `${simulationId}:${seat}` : null;

  const reloadSummary = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!scope) return undefined;
    let active = true;
    loadTasks(simulationId, withLists)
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
  }, [refreshKey, scope, simulationId, version, withLists]);

  useEffect(() => {
    if (!scope) return undefined;
    const onRefresh = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) reloadSummary();
    };
    REFRESH_EVENTS.forEach((name) => globalThis.addEventListener(name, onRefresh));
    return () => REFRESH_EVENTS.forEach((name) => globalThis.removeEventListener(name, onRefresh));
  }, [reloadSummary, scope, simulationId]);

  return { ...readCommandSummary(result, scope, version), reloadSummary };
}

export default useHeadquarters;
