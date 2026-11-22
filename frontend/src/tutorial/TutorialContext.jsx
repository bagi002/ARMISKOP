import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { needsLobby } from '../../../shared/game/lobbyStatus.js';
import { useMultiplayer } from '../context/MultiplayerContext';
import { resolveNavProfile } from '../utils/simulationNavigation';
import { hasEnteredLobby } from '../utils/lobbyEntryUi';
import useTutorialController from './useTutorialController';

const TutorialContext = createContext(null);

function useTutorialGateReady(multiplayer) {
  if (!multiplayer || multiplayer.isLoading) return false;
  if (!multiplayer.usesSeats) return true;
  if (!multiplayer.player) return false;
  if (needsLobby(multiplayer) && !hasEnteredLobby(multiplayer.simulationId, multiplayer.player.id)) return false;
  return true;
}

function TutorialProvider({ simulationId, children }) {
  const multiplayer = useMultiplayer();
  const { pathname, search } = useLocation();
  const enabled = useTutorialGateReady(multiplayer);
  const navProfile = resolveNavProfile(multiplayer.mode);
  const railExpandRef = useRef(null);
  const [railEpoch, setRailEpoch] = useState(0);

  const registerRailExpand = useCallback((fn) => {
    railExpandRef.current = fn;
    setRailEpoch((value) => value + 1);
  }, []);

  const onEnsureRail = useCallback(() => {
    railExpandRef.current?.();
  }, [railEpoch]); // eslint-disable-line react-hooks/exhaustive-deps

  const controller = useTutorialController({
    simulationId,
    navProfile,
    ownedStates: multiplayer.ownedStates ?? [],
    pathname,
    search,
    enabled,
    onEnsureRail
  });

  const value = useMemo(() => ({
    ...controller,
    enabled,
    registerRailExpand
  }), [controller, enabled, registerRailExpand]);

  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}

function useTutorial() {
  const value = useContext(TutorialContext);
  if (!value) {
    return {
      phase: 'idle',
      isActive: false,
      enabled: false,
      restart: () => {},
      registerRailExpand: () => {}
    };
  }
  return value;
}

export { TutorialProvider, useTutorial };
