import { formatPopulation } from '../../utils/cityEconomyUi';

const FALLBACK_UNITS_PER_PIXEL = 0.2;

// Gradovi na mapi; pointerdown se ne prosledjuje okviru da klik ne pokrene pomeranje mape.
// getMarkerProps (opciono) dodaje rukovaoce prevlacenja markera.
function MapCityLayer({
  markers,
  unitsPerPixel = null,
  showLabels = false,
  onSelect = null,
  getMarkerProps = null,
  draggingId = null
}) {
  const scale = unitsPerPixel ?? FALLBACK_UNITS_PER_PIXEL;

  return (
    <g className="map-city-layer">
      {markers.map((marker) => {
        const radius = marker.pixelRadius * scale;
        const select = onSelect ? () => onSelect(marker) : undefined;
        return (
          <g
            key={marker.id ?? `${marker.cell}`}
            className={[
              'map-city',
              marker.isCapital ? 'capital' : '',
              onSelect ? 'interactive' : '',
              getMarkerProps ? 'draggable' : '',
              marker.isMoved ? 'moved' : '',
              draggingId === marker.id ? 'dragging' : ''
            ].join(' ')}
            transform={`translate(${marker.x} ${marker.y})`}
            onPointerDown={onSelect ? (event) => event.stopPropagation() : undefined}
            onClick={select}
            onKeyDown={select ? (event) => (event.key === 'Enter' || event.key === ' ') && select() : undefined}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            {...(getMarkerProps ? getMarkerProps(marker) : {})}
          >
            <title>
              {`${marker.name}${marker.isCapital ? ' (glavni grad)' : ''} - ${formatPopulation(marker.population)} stanovnika`}
              {getMarkerProps ? ' - prevuci za pomjeranje unutar države' : ''}
            </title>
            {marker.isCapital ? <circle r={radius * 1.6} className="map-city-ring" /> : null}
            <circle r={radius} className="map-city-dot" />
            {showLabels ? (
              <text y={-(radius * (marker.isCapital ? 1.6 : 1) + 3 * scale)} fontSize={11 * scale} className="map-city-label">
                {marker.name}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export default MapCityLayer;
