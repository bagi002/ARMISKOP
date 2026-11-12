import { Link, Outlet, useLocation } from 'react-router-dom';
import SimulationSidebar from '../components/SimulationSidebar';
import VisualThemeToggle from '../components/VisualThemeToggle';
import SimulationMultiplayerGate from '../components/multiplayer/SimulationMultiplayerGate';
import ChroniclePopup from '../components/chronicle/ChroniclePopup';
import { MultiplayerProvider } from '../context/MultiplayerContext';

function AppLayout() {
  const { pathname } = useLocation();
  const simulationMatch = /^\/simulations\/(\d+)(?:\/.*)?$/.exec(pathname);
  const isSimulationRoute = Boolean(simulationMatch);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container header-content">
          <div className="brand-frame">
            <span className="brand-dot" aria-hidden="true" />
            <Link to="/" className="brand-mark">
              ARMISKOP
            </Link>
          </div>
          <VisualThemeToggle />
        </div>
      </header>
      <main className="container page-content">
        {isSimulationRoute ? (
          <MultiplayerProvider simulationId={simulationMatch[1]}>
            <SimulationMultiplayerGate>
              <Outlet />
              <ChroniclePopup simulationId={simulationMatch[1]} />
            </SimulationMultiplayerGate>
          </MultiplayerProvider>
        ) : (
          <div className="app-main-layout">
            <SimulationSidebar mode="global" />
            <div className="app-main-content">
              <Outlet />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default AppLayout;
