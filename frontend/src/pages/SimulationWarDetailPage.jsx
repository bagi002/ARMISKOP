import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { GameButton, ViewState } from '../components/ui';
import SimulationWarDetailView from '../components/SimulationWarDetailView';
import { useMultiplayer } from '../context/MultiplayerContext';
import useSimulationWarDetails from '../hooks/useSimulationWarDetails';
import useWarNegotiations from '../hooks/useWarNegotiations';

function SimulationWarDetailPage() {
  const { simulationId, warId } = useParams();
  const { usesSeats } = useMultiplayer();
  const { detail, isLoading, error, activeTab, modal, isSaving, actions, negotiationsVersion } = useSimulationWarDetails(simulationId, warId);
  // Pregovori o miru (REQ-SW-609); potpisan mir ponovo ucitava rat.
  const negotiations = useWarNegotiations(simulationId, warId, { version: negotiationsVersion, onSigned: actions.reload });
  // "Ponudi mir" iz ratne sobe bitke (REQ-SW-627) dolazi sa ?peace=1 i odmah otvara mirovni sporazum aktivnog rata.
  const [searchParams, setSearchParams] = useSearchParams();
  const wantsPeace = searchParams.get('peace') === '1';
  // Ponuda mira sa Sredista (REQ-SW-954) dolazi sa ?tab=negotiations i otvara tab "Pregovori" u partiji sa igracima.
  const wantsNegotiations = searchParams.get('tab') === 'negotiations';
  const warStatus = detail?.war?.status;
  useEffect(() => {
    if ((!wantsPeace && !wantsNegotiations) || !warStatus) return;
    if (wantsPeace && warStatus === 'active') actions.openModal('peace');
    if (wantsNegotiations && usesSeats) actions.setActiveTab('negotiations');
    const next = new URLSearchParams(searchParams);
    next.delete('peace');
    next.delete('tab');
    setSearchParams(next, { replace: true });
  }, [wantsPeace, wantsNegotiations, warStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Učitavanje i greška kroz ViewState (REQ-SW-952, REQ-SW-958): osvježavanje poslije radnje ne sklanja prikaz rata.
  return (
    <ViewState isLoading={isLoading} error={error} hasData={Boolean(detail)} onRetry={actions.reload}
      loadingMessage="Učitavanje rata…" errorTitle="Rat nije dostupan"
      empty={{ title: 'Rat nije dostupan', message: 'Rat ne postoji u ovoj partiji.', action: <GameButton to={`/simulations/${simulationId}/wars`}>Nazad na ratove</GameButton> }}
      isEmpty={!isLoading && !error && !detail}>
      {() => (
        <SimulationWarDetailView
          detail={detail}
          activeTab={activeTab}
          modal={modal}
          isSaving={isSaving}
          actions={actions}
          negotiations={negotiations}
        />
      )}
    </ViewState>
  );
}

export default SimulationWarDetailPage;
