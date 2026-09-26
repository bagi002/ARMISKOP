function MapLayoutToolbar({ editor, allowNewShape }) {
  const { actions, canUndo, canRedo, isComputing } = editor;

  return (
    <div className="map-layout-toolbar" role="toolbar" aria-label="Alati rasporeda">
      <div className="map-toolbar-group">
        <button type="button" className="button secondary" onClick={actions.undo} disabled={!canUndo} title="Ponisti (Ctrl+Z)">
          ↶ Ponisti
        </button>
        <button type="button" className="button secondary" onClick={actions.redo} disabled={!canRedo} title="Ponovi (Ctrl+Y)">
          ↷ Ponovi
        </button>
      </div>
      <div className="map-toolbar-group">
        <button
          type="button"
          className="button secondary"
          onClick={actions.autoLayout}
          title="Rasporedi nezakljucane drzave tako da budu kompaktne i ispune zeljene granice"
        >
          Automatski raspored
        </button>
        {allowNewShape ? (
          <button type="button" className="button secondary" onClick={actions.newShape} title="Novi oblik kontinenta, raspored drzava ostaje">
            Novi oblik kontinenta
          </button>
        ) : null}
      </div>
      <span className={`map-toolbar-status ${isComputing ? 'busy' : ''}`} aria-live="polite">
        {isComputing ? 'Racunam granice...' : 'Granice su azurne'}
      </span>
    </div>
  );
}

export default MapLayoutToolbar;
