import { Link, useParams } from 'react-router-dom';
import SimulationWarDetailView from '../components/SimulationWarDetailView';
import useSimulationWarDetails from '../hooks/useSimulationWarDetails';

function SimulationWarDetailPage() {
  const { simulationId, warId } = useParams();
  const { detail, isLoading, error, activeTab, modal, isSaving, actions } = useSimulationWarDetails(simulationId, warId);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje detalja rata...</p>
      </section>
    );
  }

  if (error || !detail) {
    return (
      <section className="panel-card">
        <h1>Rat nije dostupan</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja rata.'}</p>
        <Link to={`/simulations/${simulationId}/wars`} className="button secondary">
          Nazad na listu ratova
        </Link>
      </section>
    );
  }

  return (
    <SimulationWarDetailView
      detail={detail}
      activeTab={activeTab}
      modal={modal}
      isSaving={isSaving}
      actions={actions}
    />
  );
}

export default SimulationWarDetailPage;
