import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { fetchCommandSummary } from '../api/simulationMultiplayerApi';
import { fetchSimulationWars } from '../api/simulationWarsApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { OPEN_ITEMS_CHANGED_EVENT } from '../utils/dispatchUi';
import { readCommandSummary } from '../utils/headquartersUi';
import { readSeat } from '../utils/multiplayerSeat';
import { loadScreenRecord, readScreenRecord, writeScreenRecord } from '../utils/screenMemory';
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

// Zadaci zavise i od liste odluka i ratova, pa se pamti cijeli sažetak (REQ-SW-1420).
const tasksSource = (simulationId, withLists) => ({
  key: `/simulations/${simulationId}/zadaci/${withLists ? 'sa-listama' : 'sazetak'}`, simulationId, load: () => loadTasks(simulationId, withLists)
});

// Zadaci igraca na Sredistu (REQ-SW-584, REQ-SW-954).
// Osvjezava se posle poteza, odgovora na depesu i svake uspjesne radnje igraca, pa rijesena stavka nestaje bez ucitavanja
// stranice. refreshKey: promjena koju javlja stanje partije (npr. nov predlog drugog igraca).
function useHeadquarters(simulationId, { withSummary, withLists = true, refreshKey = '' }) {
  const seat = withSummary && simulationId ? readSeat(simulationId) : null;
  const scope = seat ? `${simulationId}:${seat}` : null;
  const known = scope ? readScreenRecord(tasksSource(simulationId, withLists)) : null;
  const [result, setResult] = useState(() => (known ? { scope, version: -1, summary: known, error: '' } : null));
  const [version, setVersion] = useState(0);
  const openedWith = useRef(refreshKey);
  const reloadSummary = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    if (!scope) return undefined;
    let active = true;
    loadScreenRecord(tasksSource(simulationId, withLists), { recent: version === 0 && refreshKey === openedWith.current })
      .then((summary) => {
        if (active) setResult({ scope, version, summary, error: '' });
      })
      .catch((error) => {
        if (!active) return;
        const accessDenied = error?.status === 400 || error?.status === 403;
        if (accessDenied) writeScreenRecord(tasksSource(simulationId, withLists), null);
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

  const shown = result?.scope === scope || !known ? result : { scope, version: -1, summary: known, error: '' };
  return { ...readCommandSummary(shown, scope, version), reloadSummary };
}

export default useHeadquarters;
