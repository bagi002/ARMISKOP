import { useMemo } from 'react';
import { buildStateMiniMap } from '../../../utils/stateMiniMapUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, GamePanel, LoadingState } from '../../ui';

function MiniMap({ mini, stateColor }) {
  const { viewBox } = mini;
  const radius = Math.max(viewBox.width, viewBox.height) * 0.012;
  return (
    <svg className="so-minimap" viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`} role="img" aria-label="Mapa moje teritorije">
      <path className="so-minimap-land" d={mini.silhouette} />
      {mini.regions.map((region) => (
        <path key={region.key} d={region.d} className={region.isMine ? 'so-minimap-mine' : 'so-minimap-other'}
          style={{ fill: region.color ?? undefined }} vectorEffect="non-scaling-stroke" />
      ))}
      {mini.occupied.map((zone) => (
        <path key={zone.key} d={zone.d} className={`so-minimap-occupied${zone.isLoss ? ' is-loss' : ''}`} vectorEffect="non-scaling-stroke" />
      ))}
      {mini.cities.map((city) => (
        <g key={city.id} className={city.isCapital ? 'so-minimap-capital' : 'so-minimap-city'}>
          <circle cx={city.x} cy={city.y} r={city.isCapital ? radius * 1.5 : radius} style={city.isCapital ? { stroke: stateColor } : undefined}>
            <title>{city.name}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

// "Moja teritorija" (REQ-SW-622): mini mapa isjecena oko mojih celija, okupirano isprekidano, gradovi i glavni grad;
// "Glavna mapa" otvara mapu igre.
function StateTerritoryCard({ simulationId, mapRecord, state, stateColor }) {
  const mini = useMemo(() => (mapRecord ? buildStateMiniMap(mapRecord, state) : null), [mapRecord, state]);
  const losses = mini?.occupied.filter((zone) => zone.isLoss).length ?? 0;
  return (
    <GamePanel className="so-territory" eyebrow={`${formatRoundedNumber(state.territoryKm2 ?? 0)} km² · ${state.cityCount ?? 0} gradova`} title="Moja teritorija" chamfered={false}>
      {mapRecord === undefined ? <LoadingState message="Ucitavanje mape..." /> : null}
      {mapRecord !== undefined && !mini ? <p className="so-note">Mapa nije dostupna ili drzava nema teritoriju na mapi.</p> : null}
      {mini ? <MiniMap mini={mini} stateColor={stateColor} /> : null}
      <div className="so-territory-foot">
        <span>{losses > 0 ? `${losses} okupiranih zona` : 'bez okupiranih zona'}</span>
        <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/map`}>Glavna mapa ›</GameButton>
      </div>
    </GamePanel>
  );
}

export default StateTerritoryCard;
