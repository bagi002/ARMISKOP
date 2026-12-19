import { editionMonthLabel } from '../../utils/chronicleUi';

// Zaglavlje lista: podaci o izdanju, naziv lista i dvostruka linija.
function ChronicleMasthead({ edition }) {
  return (
    <header className="paper-masthead">
      <div className="paper-masthead-meta">
        <span>Izdanje br. {edition.turnNumber}</span>
        <span>{editionMonthLabel(edition)}</span>
        <span>Nezavisni svjetski list</span>
      </div>
      <h1 className="paper-title">Hronika Svijeta</h1>
      <p className="paper-motto">Sve što se desilo u svijetu tokom proteklog poteza</p>
    </header>
  );
}

export default ChronicleMasthead;
