import { useCallback, useEffect, useState } from 'react';
import { fetchOpenPendingDecisions } from '../api/simulationGovernmentApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import {
  announceOpenItemsChanged,
  OPEN_ITEMS_CHANGED_EVENT,
  readLastOpenedTurn,
  shouldAutoOpen,
  sortDispatches,
  writeLastOpenedTurn
} from '../utils/dispatchUi';

// Odluke na cekanju za ladicu depesa (REQ-SW-534, REQ-SW-575). Ucitava se pri montiranju, posle poteza
// (TURN_ADVANCED_EVENT u GM-u) i kada se promijeni turnKey (potez iz statusa u partiji sa igracima).
// Posle novog poteza red se sam otvori i vodi odluku po odluku; rucno otvorena odluka se samo zatvara.
// isHeld: izvještaj poteza je otvoren ili tek stiže, pa red čeka. Za potez koji izvještaj pokriva (coveredTurn) red se ne
// otvara sam: igrač ga pokreće sa „Riješi zahtjeve“ (REQ-SW-1383).
function usePendingDecisionQueue(simulationId, { enabled = true, turnKey = null, isHeld = false, coveredTurn = null } = {}) {
  const [decisions, setDecisions] = useState([]);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [queueMode, setQueueMode] = useState(false);
  const [loadedTurn, setLoadedTurn] = useState(null);

  const load = useCallback(async () => {
    if (!simulationId || !enabled) return;
    try {
      const record = await fetchOpenPendingDecisions(simulationId);
      const sorted = sortDispatches(record.pending);
      setDecisions(sorted);
      setLoadedTurn(record.turnNumber);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
      setDecisions([]);
    }
  }, [enabled, simulationId]);

  useEffect(() => {
    load();
  }, [load, turnKey]);

  useEffect(() => {
    if (isHeld || !shouldAutoOpen({ turnNumber: loadedTurn, lastOpenedTurn: readLastOpenedTurn(simulationId), count: decisions.length })) return;
    writeLastOpenedTurn(simulationId, loadedTurn);
    if (coveredTurn !== null && Number(coveredTurn) === Number(loadedTurn)) return;
    setOpenId(decisions[0].id);
    setQueueMode(true);
  }, [coveredTurn, decisions, isHeld, loadedTurn, simulationId]);

  useEffect(() => {
    if (!simulationId) return undefined;
    const onAdvanced = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) load();
    };
    const events = [TURN_ADVANCED_EVENT, OPEN_ITEMS_CHANGED_EVENT];
    events.forEach((event) => globalThis.addEventListener(event, onAdvanced));
    return () => events.forEach((event) => globalThis.removeEventListener(event, onAdvanced));
  }, [load, simulationId]);

  const open = useCallback((decisionId, { isQueue = false } = {}) => {
    setOpenId(decisionId);
    setQueueMode(isQueue);
  }, []);

  const close = useCallback(() => {
    setOpenId(null);
    setQueueMode(false);
  }, []);

  // U redu posle poteza otvara sledecu odluku; rucno otvorena odluka se posle odgovora zatvara.
  const resolve = useCallback((decisionId) => {
    const remaining = decisions.filter((entry) => entry.id !== decisionId);
    setDecisions(remaining);
    setOpenId(queueMode && remaining.length ? remaining[0].id : null);
    if (!remaining.length) setQueueMode(false);
    announceOpenItemsChanged(simulationId);
  }, [decisions, queueMode, simulationId]);

  const current = decisions.find((entry) => entry.id === openId) ?? null;
  return { decisions, current, queueMode, error, open, close, resolve, reload: load };
}

export default usePendingDecisionQueue;
