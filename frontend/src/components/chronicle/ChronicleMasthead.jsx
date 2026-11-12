import { editionMonthLabel } from '../../utils/chronicleUi';

// Zaglavlje lista: podaci o izdanju, naziv lista i dvostruka linija.
function ChronicleMasthead({ edition }) {
  return (
    <header className="paper-masthead">
      <div className="paper-masthead-meta">
        <span>Izdanje br. {edition.turnNumber}</span>
        <span>{editionMonthLabel(edition)}</span>
        <span>Nezavisni svetski list</span>
      </div>
      <h1 className="paper-title">Hronika Sveta</h1>
      <p className="paper-motto">Sve sto se desilo u svetu tokom proteklog poteza</p>
    </header>
  );
}

export default ChronicleMasthead;
