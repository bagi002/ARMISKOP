import { useParams } from 'react-router-dom';
import GmHeadquarters from '../components/headquarters/GmHeadquarters';
import PlayerHeadquarters from '../components/headquarters/PlayerHeadquarters';
import { ErrorState, GameButton, LoadingState } from '../components/ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import useLatestChronicle from '../hooks/useLatestChronicle';
import useSimulationRecord from '../hooks/useSimulationRecord';
import { TOUR } from '../tutorial/tutorialTargets';

// Pocetna partije je "Srediste" (REQ-SW-600, REQ-SW-954): igrac vidi svoju drzavu i zadatke, a GM stanje svijeta.
function SimulationHomePage() {
  const { simulationId } = useParams();
  const { usesSeats, player } = useMultiplayer();
  const { simulation, isLoading, error, reload } = useSimulationRecord(simulationId);
  const chronicle = useLatestChronicle(simulationId);

  if (!simulation && error) {
    return (
      <ErrorState title="Partija nije učitana" message={error} onRetry={reload} isRetrying={isLoading}
        action={<GameButton variant="ghost" to="/simulations">Učitaj drugu partiju</GameButton>} />
    );
  }
  if (!simulation) return <LoadingState message="Učitavanje središta…" />;

  const Headquarters = usesSeats && player ? PlayerHeadquarters : GmHeadquarters;
  return (
    <div className="hq-root" data-tour={TOUR.hq}>
      <Headquarters simulation={simulation} simulationId={simulationId} chronicle={chronicle} />
    </div>
  );
}

export default SimulationHomePage;
