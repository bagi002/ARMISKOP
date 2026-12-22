// Mini mapa (REQ-SW-622, REQ-SW-954): "Moja teritorija" na Pregledu drzave i karta na Sredistu. Sadrzaj daje buildStateMiniMap.
function StateMiniMap({ mini, stateColor, label = 'Mapa moje teritorije', viewBox = mini.viewBox, water, renderCities }) {
  const radius = Math.max(viewBox.width, viewBox.height) * 0.012;
  return (
    <svg className={`so-minimap${mini.cellCount ? '' : ' is-whole'}`} viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`} role="img" aria-label={label}>
      <path className="so-minimap-land" d={mini.silhouette} />
      {mini.regions.map((region) => (
        <path key={region.key} d={region.d} className={region.isMine ? 'so-minimap-mine' : 'so-minimap-other'}
          style={{ fill: region.color ?? undefined }} vectorEffect="non-scaling-stroke" />
      ))}
      {mini.occupied.map((zone) => (
        <path key={zone.key} d={zone.d} className={`so-minimap-occupied${zone.isLoss ? ' is-loss' : ''}`} vectorEffect="non-scaling-stroke" />
      ))}
      {water?.lakes ? <path className="hq-map-lakes" d={water.lakes} /> : null}
      {water?.rivers ? <path className="hq-map-rivers" d={water.rivers} vectorEffect="non-scaling-stroke" /> : null}
      {mini.fog ? <path className="so-minimap-fog" d={mini.fog} fillRule="evenodd" /> : null}
      {renderCities ? renderCities() : mini.cities.map((city) => (
        <g key={city.id} className={city.isCapital ? 'so-minimap-capital' : 'so-minimap-city'}>
          <circle cx={city.x} cy={city.y} r={city.isCapital ? radius * 1.5 : radius} style={city.isCapital ? { stroke: stateColor } : undefined}>
            <title>{city.name}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

export default StateMiniMap;
