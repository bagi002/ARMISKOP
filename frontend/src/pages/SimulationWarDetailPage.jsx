import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { canActForWarSide } from '../utils/multiplayerWarUi';
import { buildWarCrumbs, resolveWarMapLink } from '../utils/warScreenUi';
import WarStyleScope from '../components/war/WarStyleScope';
import useUiModule from '../hooks/useUiModule';
import { GameButton, ViewState } from '../components/ui';
import SimulationWarDetailView from '../components/SimulationWarDetailView';
import { useMultiplayer } from '../context/MultiplayerContext';
import useSimulationWarDetails from '../hooks/useSimulationWarDetails';
import useWarNegotiations from '../hooks/useWarNegotiations';

function WarWorkspace({ simulationId, warId }) {
  const desk = useUiModule('wars');
  const multiplayer = useMultiplayer();
  const { usesSeats, isLoading: seatLoading } = multiplayer;
  const { detail, isLoading, error, activeTab, modal, isSaving, actions, negotiationsVersion } = useSimulationWarDetails(simulationId, warId, { usesSeats, desk });
  // Pregovori o miru (REQ-SW-609); potpisan mir ponovo ucitava rat.
  const negotiations = useWarNegotiations(simulationId, warId, { version: negotiationsVersion, onSigned: actions.reload });
  // "Ponudi mir" iz ratne sobe bitke (REQ-SW-627) dolazi sa ?peace=1 i odmah otvara mirovni sporazum aktivnog rata.
  const [searchParams, setSearchParams] = useSearchParams();
  const wantsPeace = searchParams.get('peace') === '1';
  const war = detail?.war;
  const mayOfferPeace = war?.status === 'active' && !seatLoading
    && (canActForWarSide(war.sideA, multiplayer) || canActForWarSide(war.sideB, multiplayer));
  useEffect(() => {
    if (!wantsPeace || !war || seatLoading) return;
    if (mayOfferPeace) actions.openModal('peace');
    const next = new URLSearchParams(searchParams);
    next.delete('peace');
    setSearchParams(next, { replace: true });
  }, [wantsPeace, war, seatLoading, mayOfferPeace]); // eslint-disable-line react-hooks/exhaustive-deps

  const crumb = buildWarCrumbs(simulationId, null, null, searchParams)[0];
  const origin = resolveWarMapLink(searchParams, simulationId);
  const back = origin.label.startsWith('Nazad') ? origin : { label: 'Nazad na ratove', to: crumb.to };

  // Učitavanje i greška kroz ViewState (REQ-SW-952, REQ-SW-958): osvježavanje poslije radnje ne sklanja prikaz rata.
  return (
    <WarStyleScope desk={desk}>
      {desk && !detail && error ? <div className="ks-war-back"><GameButton to={back.to}>{back.label}</GameButton></div> : null}
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(detail)} onRetry={actions.reload}
        loadingMessage="Učitavanje rata…" errorTitle="Rat nije dostupan"
        empty={{ title: 'Rat nije dostupan', message: 'Rat ne postoji u ovoj partiji.', action: <GameButton to={back.to}>{back.label}</GameButton> }}
        isEmpty={!isLoading && !error && !detail}>
        {() => (
          <SimulationWarDetailView
            detail={detail} desk={desk}
            activeTab={activeTab}
            modal={modal}
            isSaving={isSaving}
            actions={actions}
            negotiations={negotiations}
          />
        )}
      </ViewState>
    </WarStyleScope>
  );
}

function SimulationWarDetailPage() {
  const { simulationId, warId } = useParams();
  return <WarWorkspace key={`${simulationId}/${warId}`} simulationId={simulationId} warId={warId} />;
}

export default SimulationWarDetailPage;
