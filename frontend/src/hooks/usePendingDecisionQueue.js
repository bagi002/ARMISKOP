import { useCallback, useEffect, useRef, useState } from 'react';
import { groupJointDecisions, jointDecisionKey } from '../../../shared/government/jointDecisions.js';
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
  // Republike ostavljene bez odgovora: red ide na sljedecu depesu i ne nudi istu grupu ponovo (REQ-SW-1403).
  const skippedGroups = useRef(new Set());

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
    skippedGroups.current.clear();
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
    skippedGroups.current.clear();
    setOpenId(decisionId);
    setQueueMode(isQueue);
  }, []);

  const close = useCallback(() => {
    setOpenId(null);
    setQueueMode(false);
  }, []);

  // U redu posle poteza otvara sledecu odluku; rucno otvorena odluka se posle odgovora zatvara.
  // Zajednicka odluka (REQ-SW-1403) javlja sve rijesene brojeve odjednom.
  const resolve = useCallback((decisionIds) => {
    const resolved = [decisionIds].flat();
    const remaining = decisions.filter((entry) => !resolved.includes(entry.id));
    for (const entry of decisions) if (resolved.includes(entry.id) && jointDecisionKey(entry)) skippedGroups.current.add(jointDecisionKey(entry));
    const next = remaining.find((entry) => !skippedGroups.current.has(jointDecisionKey(entry))) ?? null;
    setDecisions(remaining);
    setOpenId(queueMode && next ? next.id : null);
    if (!next) setQueueMode(false);
    announceOpenItemsChanged(simulationId);
  }, [decisions, queueMode, simulationId]);

  const current = decisions.find((entry) => entry.id === openId) ?? null;
  const groups = groupJointDecisions(decisions);
  const position = groups.findIndex((group) => group.includes(current)) + 1;
  return { decisions, groups, current, currentGroup: groups[position - 1] ?? [], position, queueMode, error, open, close, resolve, reload: load };
}

export default usePendingDecisionQueue;
