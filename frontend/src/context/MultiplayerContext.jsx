import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { claimSeat, fetchMultiplayerStatus } from '../api/simulationMultiplayerApi';
import useSeatActions from '../hooks/useSeatActions';
import { PROPOSAL_EVENT, SEAT_EVENT, readSeat, writeSeat } from '../utils/multiplayerSeat';
import { buildOwnership, buildOwnershipPredicates, listOwnedStates, resolveAutoSeat, resolvePlayCapabilities } from '../utils/multiplayerOwnershipUi';
import { STATUS_POLL_MS } from '../utils/softRefreshUi';
// GM partija (REQ-SW-573): bez sjedista, svi GM alati, potez se pokrece direktno, sve drzave su "moje".
const GM_CONTEXT = {
  ...resolvePlayCapabilities('gm'),
  ...buildOwnershipPredicates({ mode: 'gm' }, null)
};
const MultiplayerContext = createContext(GM_CONTEXT);

function useSimulationOwnership(simulationId) {
  const [ownership, setOwnership] = useState(null);
  const reload = useCallback(async () => {
    try {
      setOwnership(buildOwnership(await fetchSimulationById(simulationId)));
    } catch {
      // Zadrzi posljednje uspjesno vlasnistvo; prolazni 404 tokom poteza ne smije baciti UI u GM.
      setOwnership((previous) => previous);
    }
  }, [simulationId]);
  useEffect(() => {
    setOwnership(null);
    reload();
  }, [reload]);
  return [ownership, reload];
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
  return { status, setStatus, refresh, turnChanged, acknowledgeTurn: () => setSeenTurn(status?.turnNumber ?? null) };
}

function MultiplayerProvider({ simulationId, children }) {
  const [ownership, reloadOwnership] = useSimulationOwnership(simulationId);
  const seat = useSeat(simulationId);
  // Partija izlaze sposobnosti umjesto gole zastavice (REQ-SW-573); svaki mod sa sjedistima koristi vlasnistvo.
  const usesSeats = Boolean(ownership) && resolvePlayCapabilities(ownership.mode).usesSeats;
  const player = usesSeats ? ownership.players.find((entry) => entry.id === seat) ?? null : null;
  // Single player (REQ-SW-580): jedino sjediste se zauzima automatski, bez pickera.
  useEffect(() => {
    if (!ownership || !usesSeats) return;
    const autoSeat = resolveAutoSeat(resolvePlayCapabilities(ownership.mode), ownership.players, seat);
    if (autoSeat) claimSeat(simulationId, autoSeat, { force: true }).then(() => writeSeat(simulationId, autoSeat)).catch(() => null);
  }, [ownership, seat, simulationId, usesSeats]);
  const live = useMultiplayerStatus(simulationId, Boolean(player));
  const seatActions = useSeatActions(simulationId, { player, seatState: live.status?.seat?.state ?? null });
  // Inbox predloga zivi u provideru, pa ostaje otvoren i kada se sadrzaj ponovo montira posle poteza (REQ-SW-577).
  const [isInboxOpen, setInboxOpen] = useState(false);

  const value = useMemo(() => {
    if (!ownership) return { ...GM_CONTEXT, isLoading: true };
    if (!usesSeats) return GM_CONTEXT;
    return {
      ...resolvePlayCapabilities(ownership.mode, player),
      ...buildOwnershipPredicates(ownership, player),
      mode: ownership.mode,
      simulationId: Number(simulationId),
      players: ownership.players,
      player,
      ownedStates: listOwnedStates(ownership, player),
      statesOfPlayer: (playerId) => listOwnedStates(ownership, { id: playerId }),
      ...seatActions,
      reloadOwnership,
      isInboxOpen,
      setInboxOpen,
      ...live
    };
  }, [usesSeats, isInboxOpen, live, ownership, player, reloadOwnership, seatActions, simulationId]);

  return <MultiplayerContext.Provider value={value}>{children}</MultiplayerContext.Provider>;
}

function useMultiplayer() {
  return useContext(MultiplayerContext);
}

export { MultiplayerProvider, useMultiplayer };
