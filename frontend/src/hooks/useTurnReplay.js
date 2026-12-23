import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchSimulationMap } from '../api/simulationMapApi';
import { isMotionReduced } from '../utils/motionPreference';
import { loadWithDeadline } from '../utils/recordPoller';
import { buildReplayChanges } from '../utils/turnReplayUi';
import { CHRONICLE_SELECTOR } from '../utils/turnTransitionUi';

// Novine najduže toliko čekaju mapu; poslije toga se otvaraju bez prikaza poteza.
const MAP_DEADLINE_MS = 4000;

// Prikaz poteza na mapi (REQ-SW-1378). Zapis mape sa početka poteza čuva se u ref-u, a poslije poteza se poredi sa novim.
// `start` poziva ljuska kad učita novi potez. isHolding: novine i sažetak poteza čekaju da se prikaz završi.
// Uz smanjeno kretanje i tokom tutorijala prikaz se ne otvara sam, ali se promjene pamte za „Ponovi potez“.
function useTurnReplay(simulationId, multiplayer, { isReady = true, isAutomatic = true } = {}) {
  const { isLoading, usesSeats, ownsState, turnChanged, turnLoadFailed } = multiplayer;
  const snapshot = useRef(null);
  const run = useRef(0);
  const [isPreparing, setPreparing] = useState(false);
  const [last, setLast] = useState(null);
  const [opened, setOpened] = useState(null);
  const isAllowed = isAutomatic && !isMotionReduced();
  const latest = useRef(null);
  // GM-u su sve države „njegove“, pa ih ne izdvaja.
  latest.current = { isAllowed, ownsState: usesSeats ? ownsState : undefined };

  const load = useCallback(
    () => loadWithDeadline((signal) => fetchSimulationMap(simulationId, { signal }), { timeoutMs: MAP_DEADLINE_MS }),
    [simulationId]
  );

  useEffect(() => {
    if (!isReady || isLoading) return undefined;
    run.current += 1;
    const id = run.current;
    load().then((record) => {
      if (id === run.current) snapshot.current = record;
    }, () => {});
    return () => { run.current += 1; };
  }, [isLoading, isReady, load]);

  const start = useCallback(async ({ turnNumber, dateLabel }) => {
    run.current += 1;
    const id = run.current;
    const previous = snapshot.current;
    const willShow = Boolean(previous) && latest.current.isAllowed && !document.querySelector(CHRONICLE_SELECTOR);
    snapshot.current = null;
    setOpened(null);
    setLast(null);
    setPreparing(willShow);
    try {
      const next = await load();
      if (id !== run.current) return;
      snapshot.current = next;
      const changes = buildReplayChanges(previous, next, { ownsState: latest.current.ownsState });
      if (!changes?.hasChanges) return;
      setLast({ id, previous, next, changes, turnNumber, dateLabel });
      if (willShow) setOpened('turn');
    } catch {
      // Prikaz je dopuna: bez mape potez teče kao i ranije.
    } finally {
      if (id === run.current) setPreparing(false);
    }
  }, [load]);

  const close = useCallback(() => setOpened(null), []);
  const replay = useCallback(() => setOpened('manual'), []);
  const isHolding = isPreparing || opened !== null || (isAllowed && Boolean(turnChanged && !turnLoadFailed));
  const canReplay = last !== null;
  const controls = useMemo(() => ({ isHolding, canReplay, replay }), [canReplay, isHolding, replay]);

  return { start, close, controls, isHolding, shown: opened ? last : null, isManual: opened === 'manual' };
}

export default useTurnReplay;
