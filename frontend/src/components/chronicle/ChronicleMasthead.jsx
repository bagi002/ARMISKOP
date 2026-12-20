import { editionMonthLabel } from '../../utils/chronicleUi';

// Zaglavlje lista: podaci o izdanju, naziv lista i dvostruka linija.
function ChronicleMasthead({ edition }) {
  return (
    <header className="paper-masthead">
      <h1 className="paper-title">Hronika Svijeta</h1>
      <div className="paper-masthead-meta">
        <span>{editionMonthLabel(edition)}</span>
        <span>Broj {edition.turnNumber}</span>
      </div>
    </header>
  );
}

export default ChronicleMasthead;
