import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import useShortcutMode from '../../hooks/useShortcutMode';
import ScreenHelp from '../tutorial/ScreenHelp';
import { TOUR } from '../../tutorial/tutorialTargets';
import { NAV_SHORTCUTS } from '../../utils/gameShellUi';
import { formatShortcut } from '../../utils/shortcutPreference';

// Druga traka Komandnog stola (REQ-SW-1292): odredišta izabranog ulaza, izabrani red je označen. Desno je mjesto na koje
// otvoreni ekran upisuje ime države i povratak (REQ-SW-1348).
function DeskDestinations({ entryLabel, destinations = [], activeKey = null, note = '', contextRef }) {
  const shortcutMode = useShortcutMode();
  if (!destinations.length && !note) return null;
  return (
    <div className="ks-destinations-row">
      <nav className="ks-destinations" data-tour={entryLabel === 'Država' ? TOUR.pageStateRail : undefined} aria-label={entryLabel ? `Odredišta: ${entryLabel}` : 'Odredišta'}>
        {note ? <p className="ks-destinations-note" role="status">{note}</p> : null}
        {destinations.map((item) => {
          const shortcut = formatShortcut(NAV_SHORTCUTS[item.tour], shortcutMode);
          return (
            <Fragment key={item.key}><Link className="ks-destination" to={item.to}
              aria-current={item.key === activeKey ? 'page' : undefined}
              aria-keyshortcuts={shortcut?.full}
              title={shortcut ? `${item.label} (${shortcut.full})` : undefined}
              data-tour={item.tour ? TOUR.nav(item.tour) : undefined}>
              {item.label}
            </Link>{item.key === activeKey ? <ScreenHelp /> : null}</Fragment>
          );
        })}
      </nav>
      <div className="ks-destinations-context" ref={contextRef} />
    </div>
  );
}

export default DeskDestinations;
