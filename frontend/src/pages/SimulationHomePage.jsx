import { useParams } from 'react-router-dom';
import EntryLoadingStatus from '../components/home/EntryLoadingStatus';
import StyleScope from '../components/komanda/StyleScope';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import { resolveNavProfile } from '../utils/simulationNavigation';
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
  const { usesSeats, player, mode } = useMultiplayer();
  const desk = useUiModule('headquarters') && resolveNavProfile(mode) === 'play' && Boolean(player);
  usePublishDeskShell(desk);
  const { simulation, isLoading, error, reload } = useSimulationRecord(simulationId);
  const chronicle = useLatestChronicle(simulationId);

  if (!simulation && error) {
    return (
      <StyleScope active={desk} className={desk ? 'ks-pending' : undefined}>
        <ErrorState title="Partija nije učitana" message={error} onRetry={reload} isRetrying={isLoading}
          action={<GameButton variant="ghost" to="/simulations">Učitaj drugu partiju</GameButton>} />
      </StyleScope>
    );
  }
  if (!simulation) return desk ? (
    <StyleScope className="ks-pending"><EntryLoadingStatus message="Učitavanje Središta…" /></StyleScope>
  ) : <LoadingState message="Učitavanje središta…" />;

  const Headquarters = usesSeats && player ? PlayerHeadquarters : GmHeadquarters;
  return (
    <StyleScope active={desk} className={desk ? 'ks-hq' : 'hq-root'} data-tour={TOUR.hq}>
      <Headquarters simulation={simulation} simulationId={simulationId} chronicle={chronicle} desk={desk} />
    </StyleScope>
  );
}

export default SimulationHomePage;
