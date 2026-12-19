import { Link } from 'react-router-dom';
import { Chip, GameButton } from '../ui';

// Gornja traka editora mapa (REQ-SW-585, REQ-SW-1060): put nazad u katalog "Scenariji", ime mape, status čuvanja
// tekstom, "Sačuvaj" (Ctrl+S) i "Izađi" (Esc). Mapa na osnovu ugrađene (`basedOn`) se čuva kao nova;
// moja mapa ima i "Sačuvaj kao novu" (original ostaje).
function MapEditorTopBar({ title, status, isSaving, onSave, onSaveAsNew = null, onExit, basedOn = null }) {
  return (
    <header className="me-topbar">
      <div className="me-topbar-title">
        <nav className="me-crumbs" aria-label="Putanja">
          <Link to="/maps" className="me-crumb" onClick={(event) => {
            event.preventDefault();
            onExit();
          }}>Scenariji</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Editor mapa</span>
        </nav>
        <h1 title={title}>{title}</h1>
        {basedOn ? <p className="me-based-on">Zasnovano na „{basedOn}“. Original se ne mijenja; čuva se kao nova mapa.</p> : null}
      </div>
      <div className="me-topbar-actions">
        <span className="me-status" role="status" aria-live="polite">
          <Chip tone={status.tone} className={`me-status-chip is-${status.kind}`}>{status.label}</Chip>
        </span>
        <GameButton variant="primary" onClick={onSave} busy={isSaving} busyLabel="Čuvanje…" shortcut="Ctrl+S">
          {basedOn ? 'Sačuvaj kao novu' : 'Sačuvaj'}
        </GameButton>
        {onSaveAsNew ? (
          <GameButton onClick={onSaveAsNew} disabled={isSaving} title="Napravi novu mapu od ove; otvorena mapa ostaje kakva je bila">
            Sačuvaj kao novu
          </GameButton>
        ) : null}
        <GameButton variant="ghost" onClick={onExit} shortcut="Esc">Izađi</GameButton>
      </div>
    </header>
  );
}

export default MapEditorTopBar;
