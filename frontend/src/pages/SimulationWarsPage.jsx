import { Link, useParams } from 'react-router-dom';
import SimulationWarsView from '../components/SimulationWarsView';
import useSimulationWars from '../hooks/useSimulationWars';

function SimulationWarsPage() {
  const { simulationId } = useParams();
  const { snapshot, isLoading, error, visibleWars, controls, modal, actions } = useSimulationWars(simulationId);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje ratova u simulaciji...</p>
      </section>
    );
  }

  if (error || !snapshot) {
    return (
      <section className="panel-card">
        <h1>Ratovi nisu dostupni</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">
          Nazad na pocetnu simulacije
        </Link>
      </section>
    );
  }

  return (
    <SimulationWarsView
      snapshot={snapshot}
      visibleWars={visibleWars}
      controls={controls}
      modal={modal}
      actions={actions}
    />
  );
}

export default SimulationWarsPage;
