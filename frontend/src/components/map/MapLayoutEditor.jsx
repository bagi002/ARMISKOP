import useMapViewport from '../../hooks/useMapViewport';
import { resolveWishStatus } from '../../utils/mapUi.js';
import MapLayoutMarkers from './MapLayoutMarkers';
import MapLayoutPanel from './MapLayoutPanel';
import MapLayoutToolbar from './MapLayoutToolbar';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

function handleShortcut(event, actions) {
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) actions.undo();
  else if (key === 'y' || (key === 'z' && event.shiftKey)) actions.redo();
  else return;
  event.preventDefault();
}

// Zajednicki alat rasporeda: kreiranje simulacije, "Napravi mapu" i podela
// drzave na clanice konfederacije.
function MapLayoutEditor({ editor, entries, groups = [], allowWishes = true, allowNewShape = true }) {
  const { result, state } = editor;
  const viewport = useMapViewport(result?.viewBox ?? null, result ? `${state.seed}|${result.cells.length}` : '');
  const colorOf = (key) => state.colors[key] ?? '#6b7a74';
  const nameOf = (key) => entries.find((entry) => entry.key === key)?.name ?? '';
  const wishes = resolveWishStatus(state.wishes, result?.neighbors, editor.isResultCurrent);

  return (
    <div className="map-layout-editor" tabIndex={-1} onKeyDown={(event) => handleShortcut(event, editor.actions)}>
      <div className="map-layout-main">
        <MapLayoutToolbar editor={editor} allowNewShape={allowNewShape} />
        {result ? (
          <MapSvgFrame
            viewport={viewport}
            className="map-layout-frame"
            ariaLabel="Raspored država na mapi"
            onMapClick={() => editor.setHighlightKey(null)}
            overlay={(
              <p className="map-frame-hint">
                Prevuci oznaku države · spusti je na drugu da zamijene mjesta · točkić miša za zum · prevuci pozadinu za pomjeranje
              </p>
            )}
          >
            <MapPoliticalLayer
              unitsPerPixel={viewport.unitsPerPixel}
              silhouette={result.silhouette}
              paths={result.paths}
              labels={result.labels}
              colorOf={colorOf}
              nameOf={nameOf}
              highlightKey={editor.highlightKey}
              onHover={editor.setHighlightKey}
            />
            <MapLayoutMarkers
              editor={editor}
              entries={entries}
              bounds={result.bounds}
              viewport={viewport}
              colorOf={colorOf}
              unmetWishes={wishes.filter((wish) => wish.satisfied === false)}
            />
          </MapSvgFrame>
        ) : (
          <div className="map-frame map-frame-loading">
            <p>{editor.error || 'Generisem kontinent...'}</p>
          </div>
        )}
        {editor.error && result ? <p className="form-message error">{editor.error}</p> : null}
      </div>
      <MapLayoutPanel
        editor={editor}
        entries={entries}
        groups={groups}
        colorOf={colorOf}
        wishes={wishes}
        allowWishes={allowWishes}
      />
    </div>
  );
}

export default MapLayoutEditor;
