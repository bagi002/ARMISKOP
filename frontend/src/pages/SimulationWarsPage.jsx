import { useParams } from 'react-router-dom';
import { ViewState } from '../components/ui';
import SimulationWarsView from '../components/SimulationWarsView';
import useSimulationWars from '../hooks/useSimulationWars';
import { useMultiplayer } from '../context/MultiplayerContext';

function SimulationWarsPage() {
  const { simulationId } = useParams();
  const multiplayer = useMultiplayer();
  const isPlayer = multiplayer.usesSeats && Boolean(multiplayer.player);
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const { snapshot, isLoading, error, visibleWars, scopedWars, controls, modal, actions } = useSimulationWars(simulationId, { usesSeats: isPlayer, ownedStateIds });

  // Učitavanje i greška sa ponovnim pokušajem kroz ViewState (REQ-SW-952, REQ-SW-958).
  return (
    <ViewState isLoading={isLoading} error={error} hasData={Boolean(snapshot)} onRetry={actions.reload}
      loadingMessage="Učitavanje ratova…" errorTitle="Ratovi nisu dostupni">
      {() => (
        <SimulationWarsView
          snapshot={snapshot}
          visibleWars={visibleWars}
          scopedWars={scopedWars}
          playerId={multiplayer.player?.id ?? null}
          controls={controls}
          modal={modal}
          actions={actions}
        />
      )}
    </ViewState>
  );
}

export default SimulationWarsPage;
