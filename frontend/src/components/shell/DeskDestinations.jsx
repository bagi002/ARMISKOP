import { Link } from 'react-router-dom';
import useShortcutMode from '../../hooks/useShortcutMode';
import { TOUR } from '../../tutorial/tutorialTargets';
import { NAV_SHORTCUTS } from '../../utils/gameShellUi';
import { formatShortcut } from '../../utils/shortcutPreference';

// Druga traka Komandnog stola (REQ-SW-1292): odredišta izabranog ulaza, izabrani red je označen.
function DeskDestinations({ entryLabel, destinations = [], activeKey = null, note = '' }) {
  const shortcutMode = useShortcutMode();
  if (!destinations.length && !note) return null;
  return (
    <nav className="ks-destinations" data-tour={entryLabel === 'Država' ? TOUR.pageStateRail : undefined} aria-label={entryLabel ? `Odredišta: ${entryLabel}` : 'Odredišta'}>
      {note ? <p className="ks-destinations-note" role="status">{note}</p> : null}
      {destinations.map((item) => {
        const shortcut = formatShortcut(NAV_SHORTCUTS[item.tour], shortcutMode);
        return (
          <Link key={item.key} className="ks-destination" to={item.to}
            aria-current={item.key === activeKey ? 'page' : undefined}
            aria-keyshortcuts={shortcut?.full}
            title={shortcut ? `${item.label} (${shortcut.full})` : undefined}
            data-tour={item.tour ? TOUR.nav(item.tour) : undefined}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default DeskDestinations;
