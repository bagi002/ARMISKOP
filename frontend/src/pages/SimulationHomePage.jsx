import { useParams } from 'react-router-dom';
import EntryLoadingStatus from '../components/home/EntryLoadingStatus';
import StyleScope from '../components/komanda/StyleScope';
import GmHeadquarters from '../components/headquarters/GmHeadquarters';
import PlayerHeadquarters from '../components/headquarters/PlayerHeadquarters';
import { ErrorState, GameButton } from '../components/ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import useSimulationRecord from '../hooks/useSimulationRecord';
import { TOUR } from '../tutorial/tutorialTargets';

// Pocetna partije je "Srediste" (REQ-SW-600, REQ-SW-954): igrac vidi svoju drzavu i zadatke, a GM stanje svijeta.
function SimulationHomePage() {
  const { simulationId } = useParams();
  const { usesSeats, player } = useMultiplayer();
  const { simulation, isLoading, error, reload } = useSimulationRecord(simulationId);

  if (!simulation && error) {
    return (
      <StyleScope className="ks-pending">
        <ErrorState title="Partija nije učitana" message={error} onRetry={reload} isRetrying={isLoading}
          action={<GameButton variant="ghost" to="/simulations">Učitaj drugu partiju</GameButton>} />
      </StyleScope>
    );
  }
  if (!simulation) return <StyleScope className="ks-pending"><EntryLoadingStatus message="Učitavanje Središta…" /></StyleScope>;

  const isPlayer = Boolean(usesSeats && player);
  const Headquarters = isPlayer ? PlayerHeadquarters : GmHeadquarters;
  return (
    <StyleScope className={isPlayer ? 'ks-hq' : 'ks-hq-world'} data-tour={TOUR.hq}>
      <Headquarters simulation={simulation} simulationId={simulationId} />
    </StyleScope>
  );
}

export default SimulationHomePage;
