import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import useAutoSeat from '../hooks/useAutoSeat';
import useMultiplayerStatus from '../hooks/useMultiplayerStatus';
import useSeatActions from '../hooks/useSeatActions';
import useSimulationOwnership from '../hooks/useSimulationOwnership';
import { SEAT_EVENT, readSeat } from '../utils/multiplayerSeat';
import { buildOwnershipPredicates, listOwnedStates, resolveAutoSeat, resolvePlayCapabilities } from '../utils/multiplayerOwnershipUi';
// GM partija (REQ-SW-573): bez sjedista, svi GM alati, potez se pokrece direktno, sve drzave su "moje".
const GM_CONTEXT = {
  ...resolvePlayCapabilities('gm'),
  ...buildOwnershipPredicates({ mode: 'gm' }, null)
};
const MultiplayerContext = createContext(GM_CONTEXT);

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

function MultiplayerProvider({ simulationId, children }) {
  const { ownership, loadError, isReloading, reload: reloadOwnership } = useSimulationOwnership(simulationId);
  const seat = useSeat(simulationId);
  // Partija izlaze sposobnosti umjesto gole zastavice (REQ-SW-573); svaki mod sa sjedistima koristi vlasnistvo.
  const usesSeats = Boolean(ownership) && resolvePlayCapabilities(ownership.mode).usesSeats;
  const player = usesSeats ? ownership.players.find((entry) => entry.id === seat) ?? null : null;
  const live = useMultiplayerStatus(simulationId, player?.id ?? null);
  const seatActions = useSeatActions(simulationId, { player, seatState: live.status?.seat?.state ?? null });
  // Single player (REQ-SW-580): jedino sjediste se zauzima automatski, bez pickera.
  const autoSeatId = usesSeats ? resolveAutoSeat(resolvePlayCapabilities(ownership.mode), ownership.players, seat) : null;
  const { autoSeatError, isClaimingSeat, claimAutoSeat } = useAutoSeat(autoSeatId, { isLost: Boolean(seatActions.lostSeat), chooseSeat: seatActions.chooseSeat });
  // Inbox predloga zivi u provideru, pa ostaje otvoren i kada se sadrzaj ponovo montira posle poteza (REQ-SW-577).
  const [inbox, setInbox] = useState(null);
  const setInboxOpen = useCallback((open, proposalId = null) => setInbox(open ? { proposalId } : null), []);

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
      isInboxOpen: Boolean(inbox),
      inboxProposalId: inbox?.proposalId ?? null,
      setInboxOpen,
      ...live
    };
  }, [autoSeatError, claimAutoSeat, isClaimingSeat, inbox, isReloading, live, loadError, ownership, player, reloadOwnership, seatActions, setInboxOpen, simulationId, usesSeats]);

  return <MultiplayerContext.Provider value={value}>{children}</MultiplayerContext.Provider>;
}

function useMultiplayer() {
  return useContext(MultiplayerContext);
}

export { MultiplayerProvider, useMultiplayer };
