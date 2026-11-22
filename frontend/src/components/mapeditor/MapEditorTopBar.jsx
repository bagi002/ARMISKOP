import { Chip, GameButton } from '../ui';

// Gornja traka editora mapa (REQ-SW-585): ime mape, stanje cuvanja, "Sacuvaj" (Ctrl+S) i "Izadji" (Esc).
// Mapa na osnovu ugradjene (`basedOn`) se cuva kao nova; moja mapa ima i "Sacuvaj kao novu" (original ostaje).
function MapEditorTopBar({ title, isDirty, isSaving, canSave, onSave, onSaveAsNew = null, onExit, basedOn = null }) {
  return (
    <header className="me-topbar">
      <div className="me-topbar-title">
        <span className="ui-eyebrow">ARMISKOP · Editor mapa</span>
        <strong>{title}</strong>
        {basedOn ? <span className="me-based-on">Zasnovano na: {basedOn} · original se ne mijenja, cuva se nova mapa</span> : null}
      </div>
      <div className="me-topbar-actions">
        {isDirty ? <Chip tone="gold">Nesacuvane izmjene</Chip> : <Chip tone="green">Sacuvano</Chip>}
        <GameButton variant="primary" onClick={onSave} disabled={!canSave || isSaving} shortcut="Ctrl+S">
          {isSaving ? 'Cuvanje...' : basedOn ? 'Sacuvaj kao novu' : 'Sacuvaj'}
        </GameButton>
        {onSaveAsNew ? (
          <GameButton onClick={onSaveAsNew} disabled={!canSave || isSaving} title="Napravi novu mapu od ove; otvorena mapa ostaje kakva je bila">
            Sacuvaj kao novu
          </GameButton>
        ) : null}
        <GameButton variant="ghost" onClick={onExit} shortcut="Esc">Izadji</GameButton>
      </div>
    </header>
  );
}

export default MapEditorTopBar;
