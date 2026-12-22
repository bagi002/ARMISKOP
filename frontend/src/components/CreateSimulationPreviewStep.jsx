import MapReadOnlyPreview from './map/MapReadOnlyPreview';
import { formatMapKm2, resolveWishStatus } from '../utils/mapUi.js';
import { formatPopulation } from '../utils/cityEconomyUi';

function CreateSimulationPreviewStep({ simulationName, startYear, editor, entries, cityMarkers = [] }) {
  const { result, state } = editor;
  const colorOf = (key) => state.colors[key] ?? '#6b7a74';
  const nameOf = (key) => entries.find((entry) => entry.key === key)?.name ?? '';
  const wishes = resolveWishStatus(state.wishes, result?.neighbors, editor.isResultCurrent);
  const unmet = wishes.filter((wish) => wish.satisfied === false);
  const mapped = entries.filter((entry) => entry.km2 > 0);

  return (
    <div className="creation-preview">
      <div className="creation-preview-summary">
        <div className="creation-preview-tile">
          <span className="ui-muted">Simulacija</span>
          <strong>{simulationName || '-'}</strong>
          <span className="ui-muted">Početak {startYear}</span>
        </div>
        <div className="creation-preview-tile">
          <span className="ui-muted">Kontinent</span>
          <strong>{formatMapKm2(mapped.reduce((sum, entry) => sum + entry.km2, 0))}</strong>
          <span className="ui-muted">{result ? `${result.cells.length.toLocaleString('sr-RS')} ćelija od 100 km²` : '...'}</span>
        </div>
        <div className="creation-preview-tile">
          <span className="ui-muted">Države na mapi</span>
          <strong>{mapped.length}</strong>
          <span className={unmet.length > 0 ? 'map-panel-status warn' : 'muted-text'}>
            {unmet.length > 0 ? `Neispunjene željene granice: ${unmet.length}` : 'Sve željene granice ispunjene'}
          </span>
        </div>
        <div className="creation-preview-tile">
          <span className="ui-muted">Gradovi</span>
          <strong>{cityMarkers.length}</strong>
          <span className="ui-muted">
            {formatPopulation(cityMarkers.reduce((sum, city) => sum + city.population, 0))} stanovnika
          </span>
        </div>
      </div>
      <MapReadOnlyPreview
        result={result}
        colorOf={colorOf}
        nameOf={nameOf}
        cityMarkers={cityMarkers}
        className="creation-preview-map"
      />
      <ul className="map-legend-inline">
        {mapped.map((entry) => (
          <li key={entry.key}>
            <span className="map-legend-swatch" style={{ background: colorOf(entry.key) }} />
            {entry.name}
            <span className="ui-muted">{formatMapKm2(entry.km2)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CreateSimulationPreviewStep;
