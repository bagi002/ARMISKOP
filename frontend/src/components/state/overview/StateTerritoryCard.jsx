import { useMemo } from 'react';
import { buildStateMiniMap } from '../../../utils/stateMiniMapUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import StateMiniMap from '../../map/StateMiniMap';
import { EmptyState, GameButton, GamePanel, LoadingState } from '../../ui';

function TerritoryMap({ mapRecord, mini, stateColor }) {
  if (mapRecord === undefined) return <LoadingState message="Učitavanje mape…" />;
  if (!mini) return <p className="so-note">Mapa nije dostupna ili država nema teritoriju na mapi.</p>;
  return <StateMiniMap mini={mini} stateColor={stateColor} />;
}

// "Moja teritorija" (REQ-SW-622): mini mapa isjecena oko mojih celija, okupirano isprekidano, gradovi i glavni grad;
// "Glavna mapa" otvara mapu igre.
function StateTerritoryCard({ simulationId, mapRecord, state, stateColor, onOpenSection }) {
  const mini = useMemo(() => (mapRecord ? buildStateMiniMap(mapRecord, state) : null), [mapRecord, state]);
  const exile = Boolean(onOpenSection && state.isExile);
  const hasUprising = exile && state.canManage;
  const losses = mini?.occupied.filter((zone) => zone.isLoss).length ?? 0;
  const occupation = losses > 0 ? `Okupirane zone: ${losses}` : 'Bez okupiranih zona';
  const facts = `${formatRoundedNumber(state.territoryKm2 ?? 0)} km² · ${state.cityCount ?? 0} gradova`;
  return (
    <GamePanel className={`so-territory${onOpenSection ? ' ks-plate ks-state-map' : ''}`}
      eyebrow={onOpenSection && mini && !exile ? `${facts} · ${occupation}` : facts} title="Moja teritorija">
      {exile ? (
        <EmptyState title="Država je u egzilu" message="Ustanak je put do povratka na teritoriju." />
      ) : <TerritoryMap mapRecord={mapRecord} mini={mini} stateColor={stateColor} />}
      <div className="so-territory-foot">
        {!onOpenSection ? <span>{losses > 0 ? `${losses} okupiranih zona` : 'bez okupiranih zona'}</span> : null}
        {onOpenSection ? <div className="ks-state-map-actions">
          <GameButton onClick={() => onOpenSection(hasUprising ? 'uprising' : 'cities')} variant="primary">
            {hasUprising ? 'Otvori Ustanak' : 'Otvori gradove'}
          </GameButton>
          <GameButton onClick={() => onOpenSection('people')} variant="secondary">Stanovništvo i obrazovanje</GameButton>
        </div> : null}
        <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/map`}>Glavna mapa ›</GameButton>
      </div>
    </GamePanel>
  );
}

export default StateTerritoryCard;
