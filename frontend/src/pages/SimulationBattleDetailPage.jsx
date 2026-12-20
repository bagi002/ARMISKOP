import { useParams, useSearchParams } from 'react-router-dom';
import { carryMapReturn, resolveWarMapLink } from '../utils/warScreenUi';
import WarStyleScope from '../components/war/WarStyleScope';
import useUiModule from '../hooks/useUiModule';
import { GameButton, ViewState } from '../components/ui';
import SimulationBattleDetailView from '../components/SimulationBattleDetailView';
import useSimulationBattleDetails from '../hooks/useSimulationBattleDetails';

function BattleWorkspace({ simulationId, warId, battleId }) {
  const desk = useUiModule('wars');
  const [searchParams] = useSearchParams();
  const { detail, isLoading, error, activeTab, withdrawalSide, actionError, isSaving, actions } =
    useSimulationBattleDetails(simulationId, warId, battleId);

  const origin = resolveWarMapLink(searchParams, simulationId);
  const back = origin.label.startsWith('Nazad') ? origin : {
    to: carryMapReturn(`/simulations/${simulationId}/wars/${warId}?tab=battles`, searchParams),
    label: 'Nazad na rat'
  };

  // Učitavanje i greška kroz ViewState (REQ-SW-952, REQ-SW-958).
  return (
    <WarStyleScope desk={desk}>
      {desk && !detail && error ? <div className="ks-war-back"><GameButton to={back.to}>{back.label}</GameButton></div> : null}
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(detail)} onRetry={actions.reload}
        loadingMessage="Učitavanje bitke…" errorTitle="Bitka nije dostupna"
        empty={{ title: 'Bitka nije dostupna', message: 'Bitka ne postoji u ovom ratu.', action: <GameButton to={back.to}>{back.label}</GameButton> }}
        isEmpty={!isLoading && !error && !detail}>
        {() => (
          <SimulationBattleDetailView
            detail={detail} desk={desk}
            activeTab={activeTab}
            withdrawalSide={withdrawalSide}
            actionError={actionError}
            isSaving={isSaving}
            actions={actions}
          />
        )}
      </ViewState>
    </WarStyleScope>
  );
}

function SimulationBattleDetailPage() {
  const { simulationId, warId, battleId } = useParams();
  return <BattleWorkspace key={`${simulationId}/${warId}/${battleId}`} simulationId={simulationId} warId={warId} battleId={battleId} />;
}

export default SimulationBattleDetailPage;
