import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchSimulationById } from '../api/simulationsApi';
import SimulationUnView from '../components/SimulationUnView';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import useSimulationUnActions from '../hooks/useSimulationUnActions';

// UN stranica (REQ-SW-208, REQ-SW-591): ucitavanje i prazno stanje u stilu igre.
function SimulationUnPage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const unActions = useSimulationUnActions(simulationId, setSimulation);

  useEffect(() => {
    let isActive = true;
    fetchSimulationById(simulationId)
      .then((response) => isActive && setSimulation(response))
      .catch((loadError) => isActive && setError(loadError.message))
      .finally(() => isActive && setIsLoading(false));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (isLoading) return <LoadingState message="Ucitavanje UN modula..." />;
  if (error || !simulation?.unOrganization) {
    return (
      <EmptyState
        title="UN modul nije dostupan"
        message={error || 'Doslo je do greske prilikom ucitavanja UN podataka.'}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>}
      />
    );
  }

  return <SimulationUnView simulation={simulation} simulationId={simulationId} unActions={unActions} />;
}

export default SimulationUnPage;
