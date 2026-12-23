import { useMemo } from 'react';
import { buildStateMiniMap } from '../../../utils/stateMiniMapUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import StateMiniMap from '../../map/StateMiniMap';
import { GameButton, GamePanel, LoadingState } from '../../ui';

function TerritoryMap({ mapRecord, mini, stateColor }) {
  if (mapRecord === undefined) return <LoadingState message="Učitavanje mape…" />;
  if (!mini) return <p className="so-note">Mapa nije dostupna ili država nema teritoriju na mapi.</p>;
  return <StateMiniMap mini={mini} stateColor={stateColor} />;
}

// "Moja teritorija" u ranijem prikazu (REQ-SW-622); na Komandnom stolu je na tom mjestu „Razvoj države“ (REQ-SW-1424).
function StateTerritoryCard({ simulationId, mapRecord, state, stateColor }) {
  const mini = useMemo(() => (mapRecord ? buildStateMiniMap(mapRecord, state) : null), [mapRecord, state]);
  const losses = mini?.occupied.filter((zone) => zone.isLoss).length ?? 0;
  return (
    <GamePanel className="so-territory" eyebrow={`${formatRoundedNumber(state.territoryKm2 ?? 0)} km² · ${state.cityCount ?? 0} gradova`} title="Moja teritorija">
      <TerritoryMap mapRecord={mapRecord} mini={mini} stateColor={stateColor} />
      <div className="so-territory-foot">
        <span>{losses > 0 ? `${losses} okupiranih zona` : 'bez okupiranih zona'}</span>
        <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/map`}>Glavna mapa ›</GameButton>
      </div>
    </GamePanel>
  );
}

export default StateTerritoryCard;
