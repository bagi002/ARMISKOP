import { useParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import SimulationBattleDetailView from '../components/SimulationBattleDetailView';
import useSimulationBattleDetails from '../hooks/useSimulationBattleDetails';

function SimulationBattleDetailPage() {
  const { simulationId, warId, battleId } = useParams();
  const { detail, isLoading, error, activeTab, withdrawalSide, actionError, isSaving, actions } =
    useSimulationBattleDetails(simulationId, warId, battleId);

  if (isLoading) return <LoadingState message="Ucitavanje detalja bitke..." />;

  if (error || !detail) {
    return (
      <EmptyState title="Bitka nije dostupna" message={error || 'Doslo je do greske prilikom ucitavanja bitke.'}
        action={<GameButton to={`/simulations/${simulationId}/wars/${warId}`}>Nazad na rat</GameButton>} />
    );
  }

  return (
    <SimulationBattleDetailView
      detail={detail}
      activeTab={activeTab}
      withdrawalSide={withdrawalSide}
      actionError={actionError}
      isSaving={isSaving}
      actions={actions}
    />
  );
}

export default SimulationBattleDetailPage;
