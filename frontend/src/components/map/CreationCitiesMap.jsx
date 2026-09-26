import useCityMarkerDrag from '../../hooks/useCityMarkerDrag';
import useMapViewport from '../../hooks/useMapViewport';
import MapCityLayer from './MapCityLayer';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

// Mapa koraka "Gradovi": gradovi se prevlace na bilo koju slobodnu celiju svoje drzave.
function CreationCitiesMap({ result, colorOf, nameOf, cityMarkers, onCityMove }) {
  const viewport = useMapViewport(result?.viewBox ?? null, result ? `${result.cells.length}|${result.viewBox.width}` : '');
  const drag = useCityMarkerDrag({ viewport, result, markers: cityMarkers, onMove: onCityMove });
  if (!result) return <div className="map-frame map-frame-loading"><p>Generisem kontinent...</p></div>;

  return (
    <MapSvgFrame
      viewport={viewport}
      className="creation-cities-map"
      ariaLabel="Polozaji gradova"
      overlay={<p className="map-frame-hint">Prevuci grad na novu lokaciju unutar njegove drzave.</p>}
    >
      <MapPoliticalLayer
        unitsPerPixel={viewport.unitsPerPixel}
        silhouette={result.silhouette}
        paths={result.paths}
        labels={result.labels}
        colorOf={colorOf}
        nameOf={nameOf}
      />
      <MapCityLayer
        markers={drag.displayedMarkers}
        unitsPerPixel={viewport.unitsPerPixel}
        showLabels={viewport.zoomRatio >= 2 || drag.draggingId !== null}
        getMarkerProps={drag.getMarkerProps}
        draggingId={drag.draggingId}
      />
    </MapSvgFrame>
  );
}

export default CreationCitiesMap;
