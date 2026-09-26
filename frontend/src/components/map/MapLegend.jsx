import { formatMapKm2 } from '../../utils/mapUi.js';

function MapLegend({ entries, highlightKey, onHover, hasHatch }) {
  return (
    <aside className="map-legend" aria-label="Legenda mape">
      <h3>Legenda</h3>
      <ul>
        {entries.map((entry) => (
          <li
            key={entry.key}
            className={highlightKey === entry.key ? 'highlighted' : ''}
            onPointerEnter={() => onHover(entry.key)}
            onPointerLeave={() => onHover(null)}
          >
            <span className="map-legend-swatch" style={{ background: entry.color }} />
            <span className="map-legend-name">
              {entry.name}
              {entry.group ? <small className="muted-text">{entry.group}</small> : null}
            </span>
            <span className="muted-text">{formatMapKm2(entry.km2)}</span>
          </li>
        ))}
      </ul>
      {hasHatch ? (
        <div className="map-legend-hatch">
          <span className="map-legend-swatch hatch" />
          <p>Srafirano: teritorija promenjena u ratu. Boja je drzave koja je drzi, pruge su boja zvanicne drzave. Postaje zvanicna mirom ili krajem rata.</p>
        </div>
      ) : null}
    </aside>
  );
}

export default MapLegend;
