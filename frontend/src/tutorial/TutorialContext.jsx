import { createContext, useContext, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../context/MultiplayerContext';
import { resolveNavProfile } from '../utils/simulationNavigation';
import { resolveEntryPhase } from '../utils/partyEntryUi';
import useTutorialController from './useTutorialController';

const TutorialContext = createContext(null);

function TutorialProvider({ simulationId, children }) {
  const multiplayer = useMultiplayer();
  const { pathname, search } = useLocation();
  const enabled = resolveEntryPhase(multiplayer) === 'game';
  const navProfile = resolveNavProfile(multiplayer.mode);

  const controller = useTutorialController({
    simulationId,
    navProfile,
    ownedStates: multiplayer.ownedStates ?? [],
    pathname,
    search,
    enabled
  });

  const value = useMemo(() => ({
    ...controller,
    enabled
  }), [controller, enabled]);

  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}

function useTutorial() {
  const value = useContext(TutorialContext);
  if (!value) {
    return {
      phase: 'idle',
      isActive: false,
      enabled: false,
      hasScreenHelp: false,
      restart: () => {},
      resume: () => {},
      resumeIndex: () => null
    };
  }
  return value;
}

export { TutorialProvider, useTutorial };
