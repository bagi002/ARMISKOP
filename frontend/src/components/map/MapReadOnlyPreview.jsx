import useMapViewport from '../../hooks/useMapViewport';
import MapCityLayer from './MapCityLayer';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';
import { buildCityLabelObstacles } from '../../utils/mapLabelAvoidance.js';

function MapReadOnlyPreview({ result, colorOf, nameOf, highlightKey = null, onHover = null, className = '', cityMarkers = [] }) {
  const viewport = useMapViewport(result?.viewBox ?? null, result ? `${result.cells.length}|${result.viewBox.width}` : '');
  if (!result) return <div className="map-frame map-frame-loading"><p>Generisem kontinent...</p></div>;
  const showCityLabels = viewport.zoomRatio >= 2;
  const labelObstacles = buildCityLabelObstacles(cityMarkers, viewport.unitsPerPixel, showCityLabels);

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
        labelObstacles={labelObstacles}
      />
      {cityMarkers.length > 0 ? (
        <MapCityLayer markers={cityMarkers} unitsPerPixel={viewport.unitsPerPixel} showLabels={showCityLabels} />
      ) : null}
    </MapSvgFrame>
  );
}

export default MapReadOnlyPreview;
