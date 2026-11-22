import { GEOGRAPHY_BRUSHES, GEOGRAPHY_MODES } from '../../utils/geographyEditUi';
import { GameButton } from '../ui';

const formatKm2 = (km2) => `${Number(km2 || 0).toLocaleString('sr-RS')} km²`;

// Panel rucne geografije (REQ-SW-594): izbor teritorije (boja, povrsina iz celija), alat, velicina cetke i akcije.
function GeographyPaintPanel({ territories, colorOf, activeKey, onSelect, mode, onMode, radius, onRadius, editor, onRelease }) {
  const activeMode = GEOGRAPHY_MODES.find((entry) => entry.key === mode);
  return (
    <aside className="geo-panel" aria-label="Rucna geografija">
      <section className="geo-section">
        <span className="ui-eyebrow">Alat</span>
        <div className="geo-segmented" role="group" aria-label="Alat cetke">
          {GEOGRAPHY_MODES.map((entry) => (
            <button key={entry.key} type="button" className={`geo-segment${entry.key === mode ? ' is-active' : ''}`}
              aria-pressed={entry.key === mode} onClick={() => onMode(entry.key)} title={entry.hint}>{entry.label}</button>
          ))}
        </div>
        <p className="geo-hint">{activeMode?.hint}</p>
        <span className="ui-eyebrow">Velicina cetke (celija)</span>
        <div className="geo-segmented" role="group" aria-label="Velicina cetke">
          {GEOGRAPHY_BRUSHES.map(([value, label]) => (
            <button key={value} type="button" className={`geo-segment${value === radius ? ' is-active' : ''}`}
              aria-pressed={value === radius} onClick={() => onRadius(value)}>{label}</button>
          ))}
        </div>
      </section>
      <section className="geo-section">
        <span className="ui-eyebrow">Teritorija cetke</span>
        <ul className="geo-territories">
          {territories.map((territory) => (
            <li key={territory.key}>
              <button type="button" className={`geo-territory${territory.key === activeKey ? ' is-active' : ''}`}
                aria-pressed={territory.key === activeKey} onClick={() => onSelect(territory.key)}>
                <span className="geo-swatch" style={{ background: colorOf(territory.key) }} aria-hidden="true" />
                <span className="geo-territory-name">{territory.name || 'Bez imena'}</span>
                <span className="geo-territory-km2">{formatKm2(territory.km2)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="geo-section geo-actions">
        <GameButton size="small" onClick={editor.actions.undo} disabled={!editor.canUndo} title="Ctrl+Z">↶ Ponisti</GameButton>
        <GameButton size="small" onClick={editor.actions.redo} disabled={!editor.canRedo} title="Ctrl+Y">↷ Ponovi</GameButton>
        <GameButton size="small" variant="ghost" onClick={onRelease} title="Odbaci rucnu geografiju i vrati generisani kontinent">
          Vrati generator
        </GameButton>
      </section>
    </aside>
  );
}

export default GeographyPaintPanel;
