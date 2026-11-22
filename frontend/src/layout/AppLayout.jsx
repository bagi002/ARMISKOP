import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SimulationMultiplayerGate from '../components/multiplayer/SimulationMultiplayerGate';
import ChroniclePopup from '../components/chronicle/ChroniclePopup';
import GameShell from '../components/shell/GameShell';
import { GameButton } from '../components/ui';
import { MultiplayerProvider } from '../context/MultiplayerContext';
import { rememberLastSimulation } from '../utils/continueSimulationUi';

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
function AppLayout() {
  const { pathname } = useLocation();
  const simulationMatch = /^\/simulations\/(\d+)(?:\/.*)?$/.exec(pathname);
  const simulationId = simulationMatch?.[1] ?? null;

  // Pocetna nudi nastavak posljednje otvorene partije (REQ-SW-569).
  useEffect(() => {
    if (simulationId) rememberLastSimulation(simulationId);
  }, [simulationId]);

  if (!simulationId) return <MenuPageFrame />;

  return (
    <MultiplayerProvider simulationId={simulationId}>
      <GameShell simulationId={simulationId} overlay={<ChroniclePopup simulationId={simulationId} />}>
        <SimulationMultiplayerGate>
          <Outlet />
        </SimulationMultiplayerGate>
      </GameShell>
    </MultiplayerProvider>
  );
}

export default AppLayout;
