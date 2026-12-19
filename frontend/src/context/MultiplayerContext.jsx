import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { fetchMultiplayerStatus } from '../api/simulationMultiplayerApi';
import useAutoSeat from '../hooks/useAutoSeat';
import useSeatActions from '../hooks/useSeatActions';
import { PROPOSAL_EVENT, SEAT_EVENT, readSeat, writeSeat } from '../utils/multiplayerSeat';
import { buildOwnership, buildOwnershipPredicates, listOwnedStates, resolveAutoSeat, resolvePlayCapabilities } from '../utils/multiplayerOwnershipUi';
import { describeEntryError } from '../utils/partyEntryUi';
import { STATUS_POLL_MS } from '../utils/softRefreshUi';
// GM partija (REQ-SW-573): bez sjedista, svi GM alati, potez se pokrece direktno, sve drzave su "moje".
const GM_CONTEXT = {
  ...resolvePlayCapabilities('gm'),
  ...buildOwnershipPredicates({ mode: 'gm' }, null)
};
const MultiplayerContext = createContext(GM_CONTEXT);

function useSimulationOwnership(simulationId) {
  const [ownership, setOwnership] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isReloading, setReloading] = useState(false);
  const reload = useCallback(async () => {
    setReloading(true);
    try {
      setOwnership(buildOwnership(await fetchSimulationById(simulationId)));
      setLoadError('');
    } catch (error) {
      // Posljednje uspjesno vlasnistvo ostaje; prolazni 404 tokom poteza ne smije baciti UI u GM. Gresku vidi samo
      // ulaz u partiju, dok vlasnistvo jos nije poznato (REQ-SW-962).
      setLoadError(describeEntryError(error));
    } finally {
      setReloading(false);
    }
  }, [simulationId]);
  useEffect(() => {
    setOwnership(null);
    setLoadError('');
    reload();
  }, [reload]);
  return { ownership, loadError, isReloading, reload };
}

function useSeat(simulationId) {
  const [seat, setSeat] = useState(() => (simulationId ? readSeat(simulationId) : null));
  useEffect(() => {
    setSeat(simulationId ? readSeat(simulationId) : null);
    const onSeat = (event) => {
      if (event.detail.simulationId === Number(simulationId)) setSeat(event.detail.playerId ?? null);
    };
    globalThis.addEventListener(SEAT_EVENT, onSeat);
    return () => globalThis.removeEventListener(SEAT_EVENT, onSeat);
  }, [simulationId]);
  return seat;
}

function useMultiplayerStatus(simulationId, enabled) {
  const [status, setStatus] = useState(null);
  const [seenTurn, setSeenTurn] = useState(null);
  const [turnLoadFailed, setTurnLoadFailed] = useState(false);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const next = await fetchMultiplayerStatus(simulationId);
      setStatus(next);
      setSeenTurn((previous) => previous ?? next.turnNumber);
    } catch {
      // Sledeci krug osvezavanja ponovo pokusava.
    }
  }, [enabled, simulationId]);
  useEffect(() => {
    setStatus(null);
    setSeenTurn(null);
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(refresh, STATUS_POLL_MS);
    globalThis.addEventListener(PROPOSAL_EVENT, refresh);
    return () => {
      clearInterval(timer);
      globalThis.removeEventListener(PROPOSAL_EVENT, refresh);
    };
  }, [enabled, refresh]);
  const turnChanged = status !== null && seenTurn !== null && status.turnNumber !== seenTurn;
  return { status, setStatus, refresh, turnChanged, turnLoadFailed, setTurnLoadFailed, acknowledgeTurn: setSeenTurn };
}

function MultiplayerProvider({ simulationId, children }) {
  const { ownership, loadError, isReloading, reload: reloadOwnership } = useSimulationOwnership(simulationId);
  const seat = useSeat(simulationId);
  // Partija izlaze sposobnosti umjesto gole zastavice (REQ-SW-573); svaki mod sa sjedistima koristi vlasnistvo.
  const usesSeats = Boolean(ownership) && resolvePlayCapabilities(ownership.mode).usesSeats;
  const player = usesSeats ? ownership.players.find((entry) => entry.id === seat) ?? null : null;
  const live = useMultiplayerStatus(simulationId, Boolean(player));
  const seatActions = useSeatActions(simulationId, { player, seatState: live.status?.seat?.state ?? null });
  // Single player (REQ-SW-580): jedino sjediste se zauzima automatski, bez pickera.
  const autoSeatId = usesSeats ? resolveAutoSeat(resolvePlayCapabilities(ownership.mode), ownership.players, seat) : null;
  const { autoSeatError, isClaimingSeat, claimAutoSeat } = useAutoSeat(autoSeatId, { isLost: Boolean(seatActions.lostSeat), chooseSeat: seatActions.chooseSeat });
  // Inbox predloga zivi u provideru, pa ostaje otvoren i kada se sadrzaj ponovo montira posle poteza (REQ-SW-577).
  const [isInboxOpen, setInboxOpen] = useState(false);

  const value = useMemo(() => {
    if (!ownership) return { ...GM_CONTEXT, isLoading: true, loadError, isReloading, reloadOwnership };
    if (!usesSeats) return GM_CONTEXT;
    return {
      ...resolvePlayCapabilities(ownership.mode, player),
      ...buildOwnershipPredicates(ownership, player),
      mode: ownership.mode,
      simulationName: ownership.name,
      simulationId: Number(simulationId),
      players: ownership.players,
      player,
      ownedStates: listOwnedStates(ownership, player),
      statesOfPlayer: (playerId) => listOwnedStates(ownership, { id: playerId }),
      ...seatActions,
      autoSeatError,
      isClaimingSeat,
      claimAutoSeat,
      reloadOwnership,
      isInboxOpen,
      setInboxOpen,
      ...live
    };
  }, [autoSeatError, claimAutoSeat, isClaimingSeat, isInboxOpen, isReloading, live, loadError, ownership, player, reloadOwnership, seatActions, simulationId, usesSeats]);

  return <MultiplayerContext.Provider value={value}>{children}</MultiplayerContext.Provider>;
}

function useMultiplayer() {
  return useContext(MultiplayerContext);
}

export { MultiplayerProvider, useMultiplayer };
