import { Link, Outlet, useLocation } from 'react-router-dom';
import SimulationSidebar from '../components/SimulationSidebar';

function AppLayout() {
  const { pathname } = useLocation();
  const isSimulationRoute = /^\/simulations\/\d+(?:\/.*)?$/.test(pathname);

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
        </div>
      </header>
      <main className="container page-content">
        {isSimulationRoute ? (
          <Outlet />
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
