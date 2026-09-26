import useMapViewport from '../../hooks/useMapViewport';
import MapCityLayer from './MapCityLayer';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

function MapReadOnlyPreview({ result, colorOf, nameOf, highlightKey = null, onHover = null, className = '', cityMarkers = [] }) {
  const viewport = useMapViewport(result?.viewBox ?? null, result ? `${result.cells.length}|${result.viewBox.width}` : '');
  if (!result) return <div className="map-frame map-frame-loading"><p>Generisem kontinent...</p></div>;

  return (
    <MapSvgFrame viewport={viewport} className={className} ariaLabel="Pregled mape">
      <MapPoliticalLayer
        unitsPerPixel={viewport.unitsPerPixel}
        silhouette={result.silhouette}
        paths={result.paths}
        labels={result.labels}
        colorOf={colorOf}
        nameOf={nameOf}
        highlightKey={highlightKey}
        onHover={onHover}
      />
      {cityMarkers.length > 0 ? (
        <MapCityLayer markers={cityMarkers} unitsPerPixel={viewport.unitsPerPixel} showLabels={viewport.zoomRatio >= 2} />
      ) : null}
    </MapSvgFrame>
  );
}

export default MapReadOnlyPreview;
