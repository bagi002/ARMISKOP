import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';

// Druga traka Komandnog stola (REQ-SW-1292): odredišta izabranog ulaza, izabrani red je označen.
function DeskDestinations({ entryLabel, destinations = [], activeKey = null, note = '' }) {
  if (!destinations.length && !note) return null;
  return (
    <nav className="ks-destinations" aria-label={entryLabel ? `Odredišta: ${entryLabel}` : 'Odredišta'}>
      {note ? <p className="ks-destinations-note">{note}</p> : null}
      {destinations.map((item) => (
        <Link
          key={item.key}
          className="ks-destination"
          to={item.to}
          aria-current={item.key === activeKey ? 'page' : undefined}
          data-tour={item.tour ? TOUR.nav(item.tour) : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export default DeskDestinations;
