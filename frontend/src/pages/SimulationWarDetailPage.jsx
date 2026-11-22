import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import SimulationWarDetailView from '../components/SimulationWarDetailView';
import useSimulationWarDetails from '../hooks/useSimulationWarDetails';
import useWarNegotiations from '../hooks/useWarNegotiations';

function SimulationWarDetailPage() {
  const { simulationId, warId } = useParams();
  const { detail, isLoading, error, activeTab, modal, isSaving, actions, negotiationsVersion } = useSimulationWarDetails(simulationId, warId);
  // Pregovori o miru (REQ-SW-609); potpisan mir ponovo ucitava rat.
  const negotiations = useWarNegotiations(simulationId, warId, { version: negotiationsVersion, onSigned: actions.reload });
  // "Ponudi mir" iz ratne sobe bitke (REQ-SW-627) dolazi sa ?peace=1 i odmah otvara mirovni sporazum aktivnog rata.
  const [searchParams, setSearchParams] = useSearchParams();
  const wantsPeace = searchParams.get('peace') === '1';
  const warStatus = detail?.war?.status;
  useEffect(() => {
    if (!wantsPeace || !warStatus) return;
    if (warStatus === 'active') actions.openModal('peace');
    const next = new URLSearchParams(searchParams);
    next.delete('peace');
    setSearchParams(next, { replace: true });
  }, [wantsPeace, warStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <LoadingState message="Ucitavanje detalja rata..." />;

  if (error || !detail) {
    return (
      <EmptyState title="Rat nije dostupan" message={error || 'Doslo je do greske prilikom ucitavanja rata.'}
        action={<GameButton to={`/simulations/${simulationId}/wars`}>Nazad na ratove</GameButton>} />
    );
  }

  return (
    <SimulationWarDetailView
      detail={detail}
      activeTab={activeTab}
      modal={modal}
      isSaving={isSaving}
      actions={actions}
      negotiations={negotiations}
    />
  );
}

export default SimulationWarDetailPage;
