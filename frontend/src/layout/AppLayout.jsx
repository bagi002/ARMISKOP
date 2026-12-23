import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import MultiplayerBar from '../components/multiplayer/MultiplayerBar';
import SimulationMultiplayerGate from '../components/multiplayer/SimulationMultiplayerGate';
import ChroniclePopup from '../components/chronicle/ChroniclePopup';
import GameShell from '../components/shell/GameShell';
import RouteLoadingFallback from '../components/shell/RouteLoadingFallback';
import { GameContentBoundary } from '../components/shell/RenderRecovery';
import ScreenGate from '../components/shell/ScreenGate';
import TutorialHost from '../components/tutorial/TutorialHost';
import { GameButton } from '../components/ui';
import { MultiplayerProvider } from '../context/MultiplayerContext';
import { TutorialProvider } from '../tutorial/TutorialContext';

// Rezervni okvir za ekrane van partije (lista i nova igra su ekrani glavnog menija, REQ-SW-579/584) (REQ-SW-572).
function MenuPageFrame() {
  return (
    <div className="gs-menu-page">
      <header className="gs-menu-page-bar">
        <GameButton variant="ghost" size="small" to="/">‹ Glavni meni</GameButton>
        <span className="ui-eyebrow">ARMISKOP</span>
      </header>
      <main className="gs-menu-page-content">
        <Outlet />
      </main>
    </div>
  );
}

// Partija dobija ljusku igre (HUD + komandna traka + pauza) umjesto zaglavlja i bocnog menija sajta.
// Gate drzi okvir zatvorenim dok igrac nema mjesto i dok cekaonica nije prosla (REQ-SW-962), pa se HUD, hronika i
// tutorijal (REQ-SW-682) montiraju tek u partiji.
function AppLayout() {
  const { pathname } = useLocation();
  const simulationMatch = /^\/simulations\/(\d+)(?:\/.*)?$/.exec(pathname);
  const simulationId = simulationMatch?.[1] ?? null;

  if (!simulationId) return <MenuPageFrame />;

  return (
    <MultiplayerProvider key={simulationId} simulationId={simulationId}>
      <SimulationMultiplayerGate>
        <TutorialProvider simulationId={simulationId}>
          <GameShell simulationId={simulationId} overlay={<ChroniclePopup simulationId={simulationId} />}>
            <MultiplayerBar />
            {/* Greška prikaza ekrana ne ruši ljusku: komandna traka, HUD i Podrška ostaju (REQ-SW-1206). */}
            <GameContentBoundary simulationId={simulationId}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <ScreenGate><Outlet /></ScreenGate>
              </Suspense>
            </GameContentBoundary>
            <TutorialHost />
          </GameShell>
        </TutorialProvider>
      </SimulationMultiplayerGate>
    </MultiplayerProvider>
  );
}

export default AppLayout;
