import { GEOGRAPHY_BRUSHES, GEOGRAPHY_MODES } from '../../utils/geographyEditUi';
import { GameButton } from '../ui';

const formatKm2 = (km2) => `${Number(km2 || 0).toLocaleString('sr-RS')} km²`;

// Panel ručne geografije (REQ-SW-594, REQ-SW-1060): alat i veličina četke kao grupe alatne trake mape,
// teritorija četke (boja, površina iz ćelija) i radnje istorije. "Vrati generator" traži potvrdu.
function GeographyPaintPanel({ territories, colorOf, activeKey, onSelect, mode, onMode, radius, onRadius, editor, onRelease }) {
  const activeMode = GEOGRAPHY_MODES.find((entry) => entry.key === mode);
  return (
    <aside className="geo-panel" aria-label="Ručna geografija">
      <section className="geo-section" aria-labelledby="geo-tool-title">
        <h3 id="geo-tool-title" className="geo-section-title">Alat četke</h3>
        <div className="geo-segmented" role="radiogroup" aria-labelledby="geo-tool-title">
          {GEOGRAPHY_MODES.map((entry) => (
            <button key={entry.key} type="button" role="radio" className={`geo-segment${entry.key === mode ? ' is-active' : ''}`}
              aria-checked={entry.key === mode} onClick={() => onMode(entry.key)} title={entry.hint}>{entry.label}</button>
          ))}
        </div>
        <p className="geo-hint">{activeMode?.hint}</p>
        <h3 id="geo-brush-title" className="geo-section-title">Veličina četke (ćelija)</h3>
        <div className="geo-segmented" role="radiogroup" aria-labelledby="geo-brush-title">
          {GEOGRAPHY_BRUSHES.map(([value, label]) => (
            <button key={value} type="button" role="radio" className={`geo-segment${value === radius ? ' is-active' : ''}`}
              aria-checked={value === radius} onClick={() => onRadius(value)}>{label}</button>
          ))}
        </div>
      </section>
      <section className="geo-section" aria-labelledby="geo-territory-title">
        <h3 id="geo-territory-title" className="geo-section-title">Teritorija četke</h3>
        <ul className="geo-territories">
          {territories.map((territory) => (
            <li key={territory.key}>
              <button type="button" className={`geo-territory${territory.key === activeKey ? ' is-active' : ''}`}
                aria-pressed={territory.key === activeKey} onClick={() => onSelect(territory.key)}>
                <span className="geo-swatch" style={{ background: colorOf(territory.key) }} aria-hidden="true" />
                <span className="geo-territory-name" title={territory.name || undefined}>{territory.name || 'Bez imena'}</span>
                <span className="geo-territory-km2">{formatKm2(territory.km2)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="geo-section geo-actions" aria-label="Istorija izmjena">
        <GameButton size="small" onClick={editor.actions.undo} disabled={!editor.canUndo} shortcut="Ctrl+Z">Poništi</GameButton>
        <GameButton size="small" onClick={editor.actions.redo} disabled={!editor.canRedo} shortcut="Ctrl+Y">Ponovi</GameButton>
        <GameButton size="small" variant="ghost" onClick={onRelease} title="Odbaci ručnu geografiju i vrati generisani kontinent">
          Vrati generator
        </GameButton>
      </section>
    </aside>
  );
}

export default GeographyPaintPanel;
