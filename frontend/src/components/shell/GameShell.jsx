import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { DeskContextProvider } from '../../context/DeskContextSlot';
import { TurnReplayProvider } from '../../context/TurnReplayContext';
import { TurnReportProvider } from '../../context/TurnReportContext';
import { UiStyleProvider } from '../../context/UiStyleContext';
import useUiModule from '../../hooks/useUiModule';
import { useDeskShell } from '../../hooks/useShellStyle';
import useShellKeyboard from '../../hooks/useShellKeyboard';
import useActiveState from '../../hooks/useActiveState';
import { useQuickSearchToggle, useRememberPlace } from '../../hooks/useQuickSearch';
import useShellSimulation from '../../hooks/useShellSimulation';
import useTurnFlow from '../../hooks/useTurnFlow';
import { useTutorial } from '../../tutorial/TutorialContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { resolveSingleArmyId } from '../../utils/armyRegistryDeskUi';
import { rememberLastSimulation } from '../../utils/continueSimulationUi';
import { buildStateSlot } from '../../utils/activeStateUi';
import { capturePauseContext } from '../../utils/feedbackUi';
import { resolveActiveNavKey, summarizeHud } from '../../utils/gameShellUi';
import { buildPlayDestinations, resolvePlayDeskLocation, resolvePlayDeskNote } from '../../utils/playDeskNav';
import { resolveNavProfile } from '../../utils/simulationNavigation';
import { buildUnDispatches } from '../../utils/unDeskUi';
import QuickSearch from '../search/QuickSearch';
import CommandRail from './CommandRail';
import GameHud from './GameHud';
import PauseMenu from './PauseMenu';
import TurnFlowLayers from './TurnFlowLayers';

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

function focusContent(event) {
  event.preventDefault();
  document.getElementById('gs-content')?.focus();
}

// Ljuska partije (REQ-SW-572, REQ-SW-953): HUD gore, komandna traka lijevo, sadrzaj ekrana i meni pauze.
// Posle poteza se sadrzaj ponovo montira (svjezi podaci bez reload-a), a `overlay` (hronika) ostaje.
// Isti put vazi za GM i za partije sa igracima (REQ-SW-577), uz prelazni ekran poteza.
// Poslije poteza idu prikaz na mapi, Hronika i izvještaj, jedno po jedno (REQ-SW-1378, REQ-SW-1383).
function GameShell({ simulationId, children, overlay }) {
  const { pathname, search } = useLocation();
  const multiplayer = useMultiplayer();
  const tutorial = useTutorial();
  const { simulation, loadFailed, replace } = useShellSimulation(simulationId);
  const [isPaused, setPaused] = useState(false);
  const [pauseContext, setPauseContext] = useState(null);
  const [pauseScreen, setPauseScreen] = useState('main');
  const pauseOpener = useRef(null);
  const [isRailOpen, setRailOpen] = useState(false);
  const [isCollapsed, setCollapsed] = useState(readCollapsed);
  const publishedDesk = useDeskShell();
  const [contextSlot, setContextSlot] = useState(null);
  const stateDesk = useUiModule('state');
  const unDesk = useUiModule('un');
  const loadedId = simulation?.id;
  const loadedMode = simulation?.mode;

  useEffect(() => {
    if (Number(loadedId) === Number(simulationId)) rememberLastSimulation(simulationId, loadedMode);
  }, [loadedId, loadedMode, simulationId]);

  const quickSearch = useQuickSearchToggle({ isBlocked: tutorial.isActive });
  useRememberPlace(simulationId);
  const openPause = useCallback((event, screen = 'main') => {
    if (tutorial.isActive) return;
    pauseOpener.current = event?.currentTarget ?? document.activeElement;
    setPauseContext(capturePauseContext(pathname, search));
    setPauseScreen(screen);
    setPaused(true);
  }, [pathname, search, tutorial.isActive]);
  const closePause = useCallback(() => {
    setPaused(false);
    setPauseContext(null);
  }, []);
  const turnFlow = useTurnFlow(simulationId, multiplayer, { simulation, replace, isTutorial: tutorial.isActive });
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

  const { activeState, orderedStates } = useActiveState(simulationId, pathname, multiplayer.ownedStates);
  const navProfile = resolveNavProfile(multiplayer.mode);
  const play = navProfile === 'play';
  const desk = play || publishedDesk;
  const { entry: deskEntry, destinationKey: deskDestinationKey } = play
    ? resolvePlayDeskLocation(pathname, search, { ownsState: multiplayer.ownsState, activeStateId: activeState?.id })
    : {};
  const deskDestinations = deskEntry ? buildPlayDestinations(simulationId, activeState?.id, { pathname, search })[deskEntry] : [];
  const deskNote = resolvePlayDeskNote(deskEntry, activeState?.id);
  const singleArmyId = play && !multiplayer.isLoading && simulation
    ? resolveSingleArmyId(simulation.armies, { activeStateId: activeState?.id, ownsState: multiplayer.ownsState })
    : null;
  const stateTab = play && ((stateDesk && deskEntry === 'state') || deskDestinationKey === 'defense')
    && pathname.startsWith(`/simulations/${simulationId}/states/`) ? new URLSearchParams(search).get('tab') : undefined;
  useShellKeyboard(simulationId, {
    isPaused: isPaused || tutorial.isActive,
    onPause: openPause,
    ownedStates: orderedStates,
    navProfile
  });
  useEffect(() => {
    setRailOpen(false);
    setPaused(false);
    setPauseContext(null);
  }, [pathname]);

  const resumeIndex = isPaused ? tutorial.resumeIndex() : null;
  const activeKey = resolveActiveNavKey(pathname, search, { navProfile, ownsState: multiplayer.ownsState, ownsArmy: multiplayer.ownsArmy });
  // Portali okvira koriste stalni meni, a portali sadržaja stil aktivnog modula (REQ-SW-1285, REQ-SW-1292).
  return (
    <TurnReplayProvider value={turnFlow.replay.controls}><TurnReportProvider value={turnFlow.report.controls}><UiStyleProvider value={desk ? 'komanda' : null}>
      <div className={`gs-root${isCollapsed ? ' rail-collapsed' : ''}${desk ? ' is-desk' : ''}`} data-tour={TOUR.shell}>
        <a href="#gs-content" className="gs-skip ui-button variant-primary" onClick={focusContent}>Preskoči na sadržaj</a>
        <GameHud
          summary={summarizeHud(simulation, { ...multiplayer, activeStateId: activeState?.id })}
          loadFailed={loadFailed}
          connectionError={multiplayer.connectionError}
          stateSlot={buildStateSlot({ simulationId, multiplayer, activeState, states: simulation?.states, stateTab })}
          simulationId={simulationId}
          unDecisions={unDesk && !multiplayer.isLoading && String(loadedId) === String(simulationId)
            ? buildUnDispatches(simulation.unOrganization, multiplayer.ownsState) : []}
          onAdvanced={turnFlow.onAdvanced}
          onPause={openPause}
          onToggleRail={() => setRailOpen((open) => !open)}
          isRailOpen={isRailOpen}
          desk={desk}
          navProfile={navProfile}
          ownedStates={orderedStates}
          activeKey={activeKey}
          activeStateId={activeState?.id}
          singleArmyId={singleArmyId}
          deskEntry={deskEntry}
          deskDestinations={deskDestinations}
          deskNote={deskNote}
          deskDestinationKey={deskDestinationKey}
          contextRef={setContextSlot}
          onSearch={quickSearch.open}
        />
        <div className="gs-body">
          {/* Komandni sto ima meni u gornjoj traci; sva odredišta lijevog menija su u DeskNav (REQ-SW-1285). */}
          {desk ? null : <CommandRail
            simulationId={simulationId}
            navProfile={navProfile}
            ownedStates={orderedStates}
            activeKey={activeKey}
            isCollapsed={isCollapsed}
            onToggleCollapsed={toggleCollapsed}
            isOpen={isRailOpen}
            onPause={openPause}
          />}
          {isRailOpen && !desk ? <button type="button" className="gs-rail-scrim" aria-label="Zatvori komandni meni" onClick={() => setRailOpen(false)} /> : null}
          <main id="gs-content" className="gs-content" tabIndex={-1} key={turnFlow.contentKey} data-tour={TOUR.content}>
            <DeskContextProvider value={contextSlot}>
              <UiStyleProvider value={publishedDesk ? 'komanda' : null}>{children}</UiStyleProvider>
            </DeskContextProvider>
          </main>
        </div>
        {overlay}
        {isPaused ? <PauseMenu initialScreen={pauseScreen} onResume={closePause} pageContext={pauseContext} opener={pauseOpener.current} onStartTutorial={tutorial.resume} onRestartTutorial={tutorial.restart}
          tutorialResume={resumeIndex === null ? null : `Nastavlja se od koraka ${resumeIndex + 1} od ${tutorial.tourLength}`} /> : null}
        <QuickSearch isOpen={quickSearch.isOpen} onClose={quickSearch.close} onPause={(screen) => openPause(null, screen)} simulationId={simulationId}
          simulation={simulation} activeStateId={activeState?.id} isPlay={play} />
        <TurnFlowLayers simulationId={simulationId} turnNumber={simulation?.turnNumber} flow={turnFlow} />
      </div>
    </UiStyleProvider></TurnReportProvider></TurnReplayProvider>
  );
}

export default GameShell;
