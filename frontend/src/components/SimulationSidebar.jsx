import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SIMULATION_NAV_GROUPS, simulationPath } from '../utils/simulationNavigation';
import SidebarIcon from './SidebarIcon';

const globalNavigationItems = [
  { label: 'Pocetna aplikacije', to: '/', icon: 'home' },
  { label: 'Pregled simulacija', to: '/simulations', icon: 'list' },
  { label: 'Nova simulacija', to: '/simulations/new', icon: 'plus' }
];

function SidebarItem({ to, icon, label, isActive }) {
  return (
    <Link to={to} className={`sidebar-item ${isActive ? 'active' : ''}`} aria-current={isActive ? 'page' : undefined} title={label}>
      <SidebarIcon name={icon} />
      <span className="sidebar-item-label">{label}</span>
    </Link>
  );
}

function SidebarQuickIcons({ group, simulationId }) {
  return (
    <div className="sidebar-group-quick">
      {group.items.map((item) => (
        <Link key={item.key} to={simulationPath(simulationId, item.routeSuffix)} className="sidebar-quick-item" title={item.label} aria-label={item.label}>
          <SidebarIcon name={item.key} />
        </Link>
      ))}
    </div>
  );
}

// Otvorena je samo grupa tekuce stranice i najvise jos jedna koju korisnik rasiri; ostale su red ikonica.
function SidebarGroup({ group, simulationId, activeItem, isExpanded, onToggle }) {
  const hasActive = group.items.some((item) => item.key === activeItem);
  const isOpen = hasActive || isExpanded;
  const listId = `sidebar-group-${group.key}`;
  return (
    <li className={`sidebar-group ${hasActive ? 'has-active' : ''} ${isOpen ? 'open' : ''}`}>
      <button
        type="button"
        className="sidebar-group-toggle"
        aria-expanded={isOpen}
        aria-controls={listId}
        disabled={hasActive}
        title={hasActive ? 'Grupa tekuce stranice' : isOpen ? 'Skupi grupu' : 'Prosiri grupu'}
        onClick={onToggle}
      >
        <span>{group.label}</span>
        <svg className="sidebar-group-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      {isOpen ? (
        <ul id={listId} className="sidebar-group-items">
          {group.items.map((item) => (
            <li key={item.key}>
              <SidebarItem
                to={simulationPath(simulationId, item.routeSuffix)}
                icon={item.key}
                label={item.label}
                isActive={activeItem === item.key}
              />
            </li>
          ))}
        </ul>
      ) : <SidebarQuickIcons group={group} simulationId={simulationId} />}
    </li>
  );
}

function SimulationSidebar({ mode = 'global', simulationId = null, activeItem = 'home' }) {
  const [expandedKey, setExpandedKey] = useState(null);

  if (mode === 'simulation' && simulationId) {
    const toggle = (key) => setExpandedKey((current) => (current === key ? null : key));
    return (
      <aside className="panel-card simulation-sidebar">
        <nav aria-label="Meni simulacije">
          <ul className="sidebar-groups">
            {SIMULATION_NAV_GROUPS.map((group) => (
              <SidebarGroup
                key={group.key}
                group={group}
                simulationId={simulationId}
                activeItem={activeItem}
                isExpanded={expandedKey === group.key}
                onToggle={() => toggle(group.key)}
              />
            ))}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <Link to="/" className="sidebar-item sidebar-exit">
            <SidebarIcon name="exit" />
            <span className="sidebar-item-label">Napusti simulaciju</span>
          </Link>
        </div>
      </aside>
    );
  }

  return (
    <aside className="panel-card simulation-sidebar">
      <nav aria-label="Globalna navigacija">
        <p className="sidebar-heading">Meni</p>
        <ul className="sidebar-group-items">
          {globalNavigationItems.map((item) => (
            <li key={item.to}><SidebarItem to={item.to} icon={item.icon} label={item.label} isActive={false} /></li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

export default SimulationSidebar;
