import useMapViewport from '../../hooks/useMapViewport';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

function MapReadOnlyPreview({ result, colorOf, nameOf, highlightKey = null, onHover = null, className = '' }) {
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
    </MapSvgFrame>
  );
}

export default MapReadOnlyPreview;
