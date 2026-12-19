import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useShellKeyboard from '../../hooks/useShellKeyboard';
import useSeatTurnRefresh from '../../hooks/useSeatTurnRefresh';
import useShellSimulation from '../../hooks/useShellSimulation';
import useTurnTransition from '../../hooks/useTurnTransition';
import { useTutorial } from '../../tutorial/TutorialContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { rememberLastSimulation } from '../../utils/continueSimulationUi';
import { capturePauseContext } from '../../utils/feedbackUi';
import { isHeadquartersPath, resolveActiveNavKey, summarizeHud } from '../../utils/gameShellUi';
import { resolveNavProfile } from '../../utils/simulationNavigation';
import { buildTurnTransition } from '../../utils/turnTransitionUi';
import CommandRail from './CommandRail';
import GameHud from './GameHud';
import PauseMenu from './PauseMenu';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import TurnTransition from './TurnTransition';
import { ShellTurnContext } from './shellTurnContext';

const RAIL_STORAGE_KEY = 'armiskop:rail-collapsed';

function readCollapsed() {
  try {
    return globalThis.localStorage?.getItem(RAIL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function storeCollapsed(value) {
  try {
    globalThis.localStorage?.setItem(RAIL_STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Traka radi i bez pamcenja.
  }
}

// Ljuska partije (REQ-SW-572): HUD gore, komandna traka lijevo, sadrzaj ekrana i meni pauze.
// Posle poteza se sadrzaj ponovo montira (svjezi podaci bez reload-a), a `overlay` (hronika) ostaje.
// Isti put vazi za GM i za partije sa igracima (REQ-SW-577), uz prelazni ekran poteza.
function GameShell({ simulationId, children, overlay }) {
  const { pathname, search } = useLocation();
  const multiplayer = useMultiplayer();
  const tutorial = useTutorial();
  const { simulation, replace } = useShellSimulation(simulationId);
  const [contentKey, setContentKey] = useState(0);
  const [isPaused, setPaused] = useState(false);
  const [pauseContext, setPauseContext] = useState(null);
  const [isRailOpen, setRailOpen] = useState(false);
  const [isCollapsed, setCollapsed] = useState(readCollapsed);
  const loadedId = simulation?.id;
  const loadedMode = simulation?.mode;

  useEffect(() => {
    if (Number(loadedId) === Number(simulationId)) rememberLastSimulation(simulationId, loadedMode);
  }, [loadedId, loadedMode, simulationId]);

  const openPause = useCallback(() => {
    if (tutorial.isActive) return;
    setPauseContext(capturePauseContext(pathname, search));
    setPaused(true);
  }, [pathname, search, tutorial.isActive]);
  const closePause = useCallback(() => {
    setPaused(false);
    setPauseContext(null);
  }, []);
  const turnTransition = useTurnTransition();
  const handleAdvanced = useCallback((updated) => {
    turnTransition.show(buildTurnTransition(simulation, updated, multiplayer));
    replace(updated);
    setContentKey((key) => key + 1);
  }, [multiplayer, replace, simulation, turnTransition.show]); // eslint-disable-line react-hooks/exhaustive-deps
  useSeatTurnRefresh(simulationId, multiplayer, handleAdvanced);
  const toggleCollapsed = () => setCollapsed((value) => {
    storeCollapsed(!value);
    return !value;
  });

  const ensureRailExpanded = useCallback(() => {
    setCollapsed(false);
    storeCollapsed(false);
    setRailOpen(true);
  }, []);
  useEffect(() => {
    tutorial.registerRailExpand?.(ensureRailExpanded);
  }, [ensureRailExpanded, tutorial.registerRailExpand]);

  const navProfile = resolveNavProfile(multiplayer.mode);
  useShellKeyboard(simulationId, {
    isPaused: isPaused || tutorial.isActive,
    onPause: openPause,
    ownedStates: multiplayer.ownedStates,
    navProfile
  });
  useEffect(() => {
    setRailOpen(false);
    setPaused(false);
    setPauseContext(null);
  }, [pathname]);

  return (
    <div className={`gs-root${isCollapsed ? ' rail-collapsed' : ''}`} data-tour={TOUR.shell}>
      <GameHud
        summary={summarizeHud(simulation, multiplayer)}
        simulationId={simulationId}
        onAdvanced={handleAdvanced}
        onPause={openPause}
        onToggleRail={() => setRailOpen((open) => !open)}
        isRailOpen={isRailOpen}
        showTurnControl={!isHeadquartersPath(pathname)}
      />
      <div className="gs-body">
        <CommandRail
          simulationId={simulationId}
          navProfile={navProfile}
          ownedStates={multiplayer.ownedStates}
          activeKey={resolveActiveNavKey(pathname, search)}
          isCollapsed={isCollapsed}
          onToggleCollapsed={toggleCollapsed}
          isOpen={isRailOpen}
          onPause={openPause}
        />
        {isRailOpen ? <button type="button" className="gs-rail-scrim" aria-label="Zatvori komandni meni" onClick={() => setRailOpen(false)} /> : null}
        <main className="gs-content" key={contentKey} data-tour={TOUR.content}>
          <ShellTurnContext.Provider value={handleAdvanced}>{children}</ShellTurnContext.Provider>
        </main>
      </div>
      {overlay}
      {isPaused ? <PauseMenu onResume={closePause} pageContext={pauseContext} onStartTutorial={tutorial.restart} /> : null}
      <TurnProcessingOverlay active={Boolean(multiplayer.status?.processing)} />
      <TurnTransition transition={turnTransition.transition} onDismiss={turnTransition.dismiss} />
    </div>
  );
}

export default GameShell;
