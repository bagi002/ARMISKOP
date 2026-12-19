import { useMemo } from 'react';
import { buildStateMiniMap } from '../../../utils/stateMiniMapUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import StateMiniMap from '../../map/StateMiniMap';
import { GameButton, GamePanel, LoadingState } from '../../ui';

// "Moja teritorija" (REQ-SW-622): mini mapa isjecena oko mojih celija, okupirano isprekidano, gradovi i glavni grad;
// "Glavna mapa" otvara mapu igre.
function StateTerritoryCard({ simulationId, mapRecord, state, stateColor }) {
  const mini = useMemo(() => (mapRecord ? buildStateMiniMap(mapRecord, state) : null), [mapRecord, state]);
  const losses = mini?.occupied.filter((zone) => zone.isLoss).length ?? 0;
  return (
    <GamePanel className="so-territory" eyebrow={`${formatRoundedNumber(state.territoryKm2 ?? 0)} km² · ${state.cityCount ?? 0} gradova`} title="Moja teritorija" chamfered={false}>
      {mapRecord === undefined ? <LoadingState message="Ucitavanje mape..." /> : null}
      {mapRecord !== undefined && !mini ? <p className="so-note">Mapa nije dostupna ili drzava nema teritoriju na mapi.</p> : null}
      {mini ? <StateMiniMap mini={mini} stateColor={stateColor} /> : null}
      <div className="so-territory-foot">
        <span>{losses > 0 ? `${losses} okupiranih zona` : 'bez okupiranih zona'}</span>
        <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/map`}>Glavna mapa ›</GameButton>
      </div>
    </GamePanel>
  );
}

export default StateTerritoryCard;
