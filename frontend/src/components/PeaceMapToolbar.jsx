import { GameButton } from './ui';
// Traka alata mape sporazuma: grupe izbora (prikaz, alat, cetka) i "Ponisti".
function PeaceMapToolbar({ groups, canUndo = false, onUndo = null, children = null }) {
  return (
    <div className="peace-transfer-toolbar peace-map-toolbar">
      {groups.map((group) => (
        <div key={group.label} className="peace-map-tool-group">
          <span className="peace-map-tool-label">{group.label}</span>
          <div className="map-mode-toggle" role="radiogroup" aria-label={group.label}>
            {group.options.map(([key, text]) => (
              <button key={key} type="button" role="radio" aria-checked={group.value === key}
                className={group.value === key ? 'active' : ''} onClick={() => group.onChange(key)} disabled={group.disabled}>
                {text}
              </button>
            ))}
          </div>
        </div>
      ))}
      {children}
      {onUndo ? (
        <GameButton variant="ghost" className="peace-map-undo" onClick={onUndo} disabled={!canUndo} title="Ctrl+Z">
          Poništi
        </GameButton>
      ) : null}
    </div>
  );
}

export default PeaceMapToolbar;
