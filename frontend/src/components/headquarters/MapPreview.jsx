import { useMemo } from 'react';
import { TOUR } from '../../tutorial/tutorialTargets';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { buildStateMiniMap } from '../../utils/stateMiniMapUi';
import StateMiniMap from '../map/StateMiniMap';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

// Sazeta karta (REQ-SW-954): izabrana drzava na istoj mini mapi kao na Pregledu drzave, sa maglom rata iz zapisa
// mape. Bez drzave (GM, posmatrac) crta cijelu mapu. Puna mapa ostaje poseban ekran.
function MapPreview({ simulationId, state = null, preview, frameWorld = false }) {
  const { record, isLoading, error, reload } = preview;
  const mini = useMemo(() => (record ? buildStateMiniMap(record, state, { wholeMap: true, frameWorld }) : null), [record, state, frameWorld]);
  const losses = mini?.occupied.filter((zone) => zone.isLoss).length ?? 0;
  return (
    <GamePanel className="hq-map" data-tour={TOUR.hqMap}>
      <PanelHead title="Mapa" action={<GameButton size="small" to={`/simulations/${simulationId}/map`}>Otvori mapu</GameButton>} />
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(record)} isEmpty={!mini} onRetry={reload}
        errorTitle="Karta nije učitana" loadingMessage="Učitavanje karte…"
        empty={{ title: 'Partija nema mapu', message: 'Mapu možeš napraviti na ekranu Mapa.' }}>
        {() => (
          <>
            <StateMiniMap mini={mini} stateColor={state?.color} label={frameWorld ? 'Karta partije' : state ? `Karta države ${state.name}` : 'Karta svih država'} />
            {state ? (
              <p className="hq-map-note">
                <span>{formatRoundedNumber(state.territoryKm2 ?? 0)} km²</span>
                <span>{losses ? `okupirane zone: ${losses}` : 'bez okupiranih zona'}</span>
                {mini.fog ? <span>tamnije: magla rata</span> : null}
              </p>
            ) : null}
          </>
        )}
      </ViewState>
    </GamePanel>
  );
}

export default MapPreview;
