import { useParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import SimulationWarsView from '../components/SimulationWarsView';
import useSimulationWars from '../hooks/useSimulationWars';
import { useMultiplayer } from '../context/MultiplayerContext';

function SimulationWarsPage() {
  const { simulationId } = useParams();
  const multiplayer = useMultiplayer();
  const isPlayer = multiplayer.usesSeats && Boolean(multiplayer.player);
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const { snapshot, isLoading, error, visibleWars, scopedWars, controls, modal, actions } = useSimulationWars(simulationId, { usesSeats: isPlayer, ownedStateIds });

  if (isLoading) return <LoadingState message="Ucitavanje ratova u simulaciji..." />;

  if (error || !snapshot) {
    return (
      <EmptyState title="Ratovi nisu dostupni" message={error || 'Doslo je do greske prilikom ucitavanja podataka.'}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  return (
    <SimulationWarsView
      snapshot={snapshot}
      visibleWars={visibleWars}
      scopedWars={scopedWars}
      playerId={multiplayer.player?.id ?? null}
      controls={controls}
      modal={modal}
      actions={actions}
    />
  );
}

export default SimulationWarsPage;
