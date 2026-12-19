import { Link } from 'react-router-dom';
import SidebarIcon from '../SidebarIcon';
import useShortcutMode from '../../hooks/useShortcutMode';
import { TOUR } from '../../tutorial/tutorialTargets';
import { buildRailGroups } from '../../utils/gameShellUi';
import { formatShortcut } from '../../utils/shortcutPreference';
import { resolveNavHref } from '../../utils/simulationNavigation';

const RAIL_GROUPS = Object.freeze({ full: buildRailGroups('full'), play: buildRailGroups('play') });

// Lijeva komandna traka umjesto bocnog menija sajta: grupe, ikone, nazivi i precice (REQ-SW-572).
// Sklopljena traka prikazuje ikone, a nazivi ostaju za citace ekrana i u opisu na hover (REQ-SW-953); na uskom ekranu je fioka koju otvara HUD.
// navProfile (REQ-SW-598): 'full' u GM i GM-MP, 'play' (bez administracije svijeta) u SP i MP.
// ownedStates (REQ-SW-599): "Moja drzava" vodi na izabranu drzavu igraca, prvu u listi.
// Oznaka prečice prati izbor iz Podešavanja: broj, Shift+broj ili bez oznake kad su isključene (REQ-SW-1091).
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
  const shortcutMode = useShortcutMode();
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
                const shortcut = formatShortcut(item.shortcut, shortcutMode);
                return (
                  <li key={item.key}>
                    <Link
                      to={resolveNavHref(simulationId, item, { ownedStates })}
                      className={`gs-rail-item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      aria-keyshortcuts={shortcut?.full}
                      title={shortcut ? `${item.label} (${shortcut.full})` : item.label}
                      data-tour={TOUR.nav(item.key)}
                    >
                      <SidebarIcon name={item.key} />
                      <span className="gs-rail-label">{item.label}</span>
                      {shortcut ? <kbd className="gs-rail-key" aria-hidden="true">{shortcut.short}</kbd> : null}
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
        <button type="button" className="gs-rail-collapse" onClick={onToggleCollapsed} aria-expanded={!isCollapsed} aria-controls="gs-rail"
          aria-label="Puni nazivi menija" title={isCollapsed ? 'Proširi meni' : 'Sklopi meni'}>
          <svg viewBox="0 0 12 10" width="12" height="10" aria-hidden="true"><path d={isCollapsed ? 'M1 1l4 4-4 4M7 1l4 4-4 4' : 'M5 1L1 5l4 4M11 1L7 5l4 4'} /></svg>
        </button>
      </div>
    </aside>
  );
}

export default CommandRail;
