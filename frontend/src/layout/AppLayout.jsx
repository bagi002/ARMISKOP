import { Link, NavLink, Outlet } from 'react-router-dom';

function AppLayout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container header-content">
          <Link to="/" className="brand-mark">
            ARMISKOP
          </Link>
          <nav className="main-nav" aria-label="Main Navigation">
            <NavLink to="/" end className="nav-link">
              Pocetna
            </NavLink>
            <NavLink to="/simulations/new" className="nav-link">
              Nova simulacija
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="container page-content">
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;
