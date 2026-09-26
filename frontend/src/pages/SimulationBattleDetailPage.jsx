import { Link, useParams } from 'react-router-dom';
import SimulationBattleDetailView from '../components/SimulationBattleDetailView';
import useSimulationBattleDetails from '../hooks/useSimulationBattleDetails';

function SimulationBattleDetailPage() {
  const { simulationId, warId, battleId } = useParams();
  const {
    detail,
    warForces,
    isLoading,
    error,
    activeTab,
    reinforcementSide,
    withdrawalSide,
    actionError,
    isSaving,
    actions
  } = useSimulationBattleDetails(simulationId, warId, battleId);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje detalja bitke...</p>
      </section>
    );
  }

  if (error || !detail) {
    return (
      <section className="panel-card">
        <h1>Bitka nije dostupna</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja bitke.'}</p>
        <Link to={`/simulations/${simulationId}/wars/${warId}`} className="button secondary">
          Nazad na rat
        </Link>
      </section>
    );
  }

  return (
    <SimulationBattleDetailView
      detail={detail}
      warForces={warForces}
      activeTab={activeTab}
      reinforcementSide={reinforcementSide}
      withdrawalSide={withdrawalSide}
      actionError={actionError}
      isSaving={isSaving}
      actions={actions}
    />
  );
}

export default SimulationBattleDetailPage;
