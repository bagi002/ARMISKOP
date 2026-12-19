import { GameButton } from '../ui';

// Traka alata rasporeda (REQ-SW-1060): istorija i raspored u grupama, status računanja tekstom i oznakom.
function MapLayoutToolbar({ editor, allowNewShape }) {
  const { actions, canUndo, canRedo, isComputing } = editor;

  return (
    <div className="map-layout-toolbar" role="toolbar" aria-label="Alati rasporeda">
      <div className="map-toolbar-group" role="group" aria-label="Istorija izmjena">
        <GameButton onClick={actions.undo} disabled={!canUndo} shortcut="Ctrl+Z">Poništi</GameButton>
        <GameButton onClick={actions.redo} disabled={!canRedo} shortcut="Ctrl+Y">Ponovi</GameButton>
      </div>
      <div className="map-toolbar-group" role="group" aria-label="Raspored">
        <GameButton onClick={actions.autoLayout} title="Rasporedi nezaključane države tako da budu kompaktne i ispune željene granice">
          Automatski raspored
        </GameButton>
        {allowNewShape ? (
          <GameButton onClick={actions.newShape} title="Novi oblik kontinenta, raspored država ostaje">
            Novi oblik kontinenta
          </GameButton>
        ) : null}
      </div>
      <span className={`map-toolbar-status ${isComputing ? 'busy' : ''}`} role="status" aria-live="polite">
        {isComputing ? 'Računam granice…' : 'Granice su ažurne'}
      </span>
    </div>
  );
}

export default MapLayoutToolbar;
