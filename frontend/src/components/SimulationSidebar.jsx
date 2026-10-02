import { Link } from 'react-router-dom';

const globalNavigationItems = [
  { label: 'Pocetna aplikacije', to: '/' },
  { label: 'Pregled simulacija', to: '/simulations' },
  { label: 'Nova simulacija', to: '/simulations/new' }
];

const simulationMenuItems = [
  { key: 'home', label: 'Pocetna simulacije', implemented: true, routeSuffix: '' },
  { key: 'states', label: 'Drzave u simulaciji', implemented: true, routeSuffix: '/states' },
  { key: 'map', label: 'Mapa', implemented: true, routeSuffix: '/map' },
  { key: 'cities', label: 'Gradovi', implemented: true, routeSuffix: '/cities' },
  { key: 'factories', label: 'Fabrike', implemented: true, routeSuffix: '/factories' },
  { key: 'armies', label: 'Vojske', implemented: true, routeSuffix: '/armies' },
  { key: 'wars', label: 'Ratovi i bitke', implemented: true, routeSuffix: '/wars' },
  { key: 'market', label: 'Vojni market', implemented: true, routeSuffix: '/market' },
  { key: 'companies', label: 'Kompanije', implemented: true, routeSuffix: '/companies' },
  { key: 'un', label: 'UN', implemented: true, routeSuffix: '/un' },
  { key: 'statistics', label: 'Statistika', implemented: true, routeSuffix: '/statistics' },
  { key: 'alliances', label: 'Savezi', implemented: false }
];

function SimulationSidebar({ mode = 'global', simulationId = null, activeItem = 'home' }) {
  if (mode === 'simulation') {
    const simulationRootPath = simulationId ? `/simulations/${simulationId}` : null;

    return (
      <aside className="panel-card simulation-sidebar">
        <h2>Meni</h2>
        <ul className="sidebar-menu-list">
          {simulationMenuItems.map((item) => (
            <li key={item.label}>
              {item.implemented && simulationRootPath ? (
                <Link
                  to={`${simulationRootPath}${item.routeSuffix}`}
                  className={`sidebar-link sidebar-menu-link ${activeItem === item.key ? 'active-link' : ''}`}
                >
                  <span>{item.label}</span>
                </Link>
              ) : (
                <button type="button" className="sidebar-menu-item upcoming" disabled>
                  <span>{item.label}</span>
                  <span className="sidebar-badge">Uskoro</span>
                </button>
              )}
            </li>
          ))}
          <li>
            <Link to="/" className="sidebar-link sidebar-menu-link sidebar-exit-link">
              Napusti simulaciju
            </Link>
          </li>
        </ul>
      </aside>
    );
  }

  return (
    <aside className="panel-card simulation-sidebar">
      <h2>Meni</h2>
      <nav className="sidebar-nav" aria-label="Global Navigation">
        {globalNavigationItems.map((item) => (
          <Link key={item.to} to={item.to} className="sidebar-link">
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export default SimulationSidebar;
