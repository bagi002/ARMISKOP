import { Link } from 'react-router-dom';

const globalNavigationItems = [
  { label: 'Pocetna aplikacije', to: '/' },
  { label: 'Pregled simulacija', to: '/simulations' },
  { label: 'Nova simulacija', to: '/simulations/new' }
];

const simulationMenuItems = [
  { label: 'Pocetna simulacije', implemented: true },
  { label: 'Drzave u simulaciji', implemented: false },
  { label: 'Vojske', implemented: false },
  { label: 'Ratovi i bitke', implemented: false },
  { label: 'Vojni market', implemented: false },
  { label: 'UN', implemented: false },
  { label: 'Savezi', implemented: false }
];

function SimulationSidebar({ mode = 'global' }) {
  if (mode === 'simulation') {
    return (
      <aside className="panel-card simulation-sidebar">
        <h2>Meni</h2>
        <ul className="sidebar-menu-list">
          {simulationMenuItems.map((item, index) => (
            <li key={item.label}>
              <button
                type="button"
                className={`sidebar-menu-item ${index === 0 ? 'active' : ''} ${item.implemented ? 'implemented' : 'upcoming'}`}
                disabled
              >
                <span>{item.label}</span>
                {!item.implemented ? <span className="sidebar-badge">Uskoro</span> : null}
              </button>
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
