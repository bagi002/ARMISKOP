import { useParams } from 'react-router-dom';
import { GameButton, ViewState } from '../components/ui';
import SimulationBattleDetailView from '../components/SimulationBattleDetailView';
import useSimulationBattleDetails from '../hooks/useSimulationBattleDetails';

function SimulationBattleDetailPage() {
  const { simulationId, warId, battleId } = useParams();
  const { detail, isLoading, error, activeTab, withdrawalSide, actionError, isSaving, actions } =
    useSimulationBattleDetails(simulationId, warId, battleId);

  // Učitavanje i greška kroz ViewState (REQ-SW-952, REQ-SW-958).
  return (
    <ViewState isLoading={isLoading} error={error} hasData={Boolean(detail)} onRetry={actions.reload}
      loadingMessage="Učitavanje bitke…" errorTitle="Bitka nije dostupna"
      empty={{ title: 'Bitka nije dostupna', message: 'Bitka ne postoji u ovom ratu.', action: <GameButton to={`/simulations/${simulationId}/wars/${warId}`}>Nazad na rat</GameButton> }}
      isEmpty={!isLoading && !error && !detail}>
      {() => (
        <SimulationBattleDetailView
          detail={detail}
          activeTab={activeTab}
          withdrawalSide={withdrawalSide}
          actionError={actionError}
          isSaving={isSaving}
          actions={actions}
        />
      )}
    </ViewState>
  );
}

export default SimulationBattleDetailPage;
