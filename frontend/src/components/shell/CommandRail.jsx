import { Link } from 'react-router-dom';
import SidebarIcon from '../SidebarIcon';
import { TOUR } from '../../tutorial/tutorialTargets';
import { buildRailGroups } from '../../utils/gameShellUi';
import { resolveNavHref } from '../../utils/simulationNavigation';

const RAIL_GROUPS = Object.freeze({ full: buildRailGroups('full'), play: buildRailGroups('play') });

// Lijeva komandna traka umjesto bocnog menija sajta: grupe, ikone, nazivi i precice (REQ-SW-572).
// Sklopljena traka prikazuje samo ikone; na uskom ekranu je fioka koju otvara HUD.
// navProfile (REQ-SW-598): 'full' u GM i GM-MP, 'play' (bez administracije svijeta) u SP i MP.
// ownedStates (REQ-SW-599): "Moja drzava" vodi na prvu drzavu igraca.
function CommandRail({
  simulationId,
  navProfile = 'full',
  ownedStates = [],
  activeKey,
  isCollapsed,
  onToggleCollapsed,
  isOpen,
  onPause
}) {
  const classes = ['gs-rail', isCollapsed ? 'is-collapsed' : '', isOpen ? 'is-open' : ''].filter(Boolean).join(' ');
  return (
    <aside id="gs-rail" className={classes} data-tour={TOUR.rail}>
      <nav aria-label="Komandni meni">
        {(RAIL_GROUPS[navProfile] ?? RAIL_GROUPS.full).map((group) => (
          <section key={group.key} className="gs-rail-group">
            <h2 className="gs-rail-heading">{group.label}</h2>
            <ul>
              {group.items.map((item) => {
                const isActive = item.key === activeKey;
                return (
                  <li key={item.key}>
                    <Link
                      to={resolveNavHref(simulationId, item, { ownedStates })}
                      className={`gs-rail-item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
                      data-tour={TOUR.nav(item.key)}
                    >
                      <SidebarIcon name={item.key} />
                      <span className="gs-rail-label">{item.label}</span>
                      {item.shortcut ? <kbd className="gs-rail-key">{item.shortcut}</kbd> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
      <div className="gs-rail-foot">
        <button type="button" className="gs-rail-item" onClick={onPause} title="Meni pauze (Esc)" data-tour={TOUR.railPause}>
          <SidebarIcon name="exit" />
          <span className="gs-rail-label">Meni pauze</span>
          <kbd className="gs-rail-key">Esc</kbd>
        </button>
        <button type="button" className="gs-rail-collapse" onClick={onToggleCollapsed} aria-label={isCollapsed ? 'Rasiri komandni meni' : 'Skupi komandni meni'}>
          {isCollapsed ? '»' : '«'}
        </button>
      </div>
    </aside>
  );
}

export default CommandRail;
