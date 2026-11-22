import { GameButton } from '../ui';
function MapLayoutToolbar({ editor, allowNewShape }) {
  const { actions, canUndo, canRedo, isComputing } = editor;

  return (
    <div className="map-layout-toolbar" role="toolbar" aria-label="Alati rasporeda">
      <div className="map-toolbar-group">
        <GameButton onClick={actions.undo} disabled={!canUndo} title="Ponisti (Ctrl+Z)">
          ↶ Ponisti
        </GameButton>
        <GameButton onClick={actions.redo} disabled={!canRedo} title="Ponovi (Ctrl+Y)">
          ↷ Ponovi
        </GameButton>
      </div>
      <div className="map-toolbar-group">
        <GameButton onClick={actions.autoLayout} title="Rasporedi nezakljucane drzave tako da budu kompaktne i ispune zeljene granice">
          Automatski raspored
        </GameButton>
        {allowNewShape ? (
          <GameButton onClick={actions.newShape} title="Novi oblik kontinenta, raspored drzava ostaje">
            Novi oblik kontinenta
          </GameButton>
        ) : null}
      </div>
      <span className={`map-toolbar-status ${isComputing ? 'busy' : ''}`} aria-live="polite">
        {isComputing ? 'Racunam granice...' : 'Granice su azurne'}
      </span>
    </div>
  );
}

export default MapLayoutToolbar;
