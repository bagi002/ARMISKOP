import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { fetchMultiplayerStatus } from '../api/simulationMultiplayerApi';
import { PROPOSAL_EVENT, SEAT_EVENT, readSeat, writeSeat } from '../utils/multiplayerSeat';
import { buildOwnership } from '../utils/multiplayerOwnershipUi';

const POLL_INTERVAL_MS = 4000;
const SINGLE_PLAYER = {
  isMultiplayer: false,
  ownsState: () => true,
  ownsArmy: () => true,
  ownsCityState: () => true,
  ownedByOtherPlayer: () => false
};
const MultiplayerContext = createContext(SINGLE_PLAYER);

const FAILED_OWNERSHIP = { mode: 'single', players: [], stateOwners: new Map(), armyStates: new Map() };

function useSimulationOwnership(simulationId) {
  const [ownership, setOwnership] = useState(null);
  const reload = useCallback(async () => {
    try {
      setOwnership(buildOwnership(await fetchSimulationById(simulationId)));
    } catch {
      setOwnership(FAILED_OWNERSHIP);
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
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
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
  const isMultiplayer = ownership?.mode === 'multiplayer';
  const player = isMultiplayer ? ownership.players.find((entry) => entry.id === seat) ?? null : null;
  const live = useMultiplayerStatus(simulationId, Boolean(player));

  const value = useMemo(() => {
    if (!ownership) return { ...SINGLE_PLAYER, isLoading: true };
    if (!isMultiplayer) return SINGLE_PLAYER;
    const ownsState = (stateId) => Boolean(player) && ownership.stateOwners.get(Number(stateId)) === player.id;
    return {
      isMultiplayer: true,
      simulationId: Number(simulationId),
      players: ownership.players,
      player,
      ownsState,
      ownsCityState: ownsState,
      ownedByOtherPlayer: (stateId) => {
        const ownerId = ownership.stateOwners.get(Number(stateId)) ?? null;
        return ownerId !== null && ownerId !== player?.id;
      },
      ownsArmy: (armyId) => ownsState(ownership.armyStates.get(Number(armyId))),
      chooseSeat: (playerId) => writeSeat(simulationId, playerId),
      leaveSeat: () => writeSeat(simulationId, null),
      reloadOwnership,
      ...live
    };
  }, [isMultiplayer, live, ownership, player, reloadOwnership, simulationId]);

  return <MultiplayerContext.Provider value={value}>{children}</MultiplayerContext.Provider>;
}

function useMultiplayer() {
  return useContext(MultiplayerContext);
}

export { MultiplayerProvider, useMultiplayer };
