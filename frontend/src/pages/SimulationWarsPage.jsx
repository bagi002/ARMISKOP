import { useParams } from 'react-router-dom';
import WarStyleScope from '../components/war/WarStyleScope';
import useUiModule from '../hooks/useUiModule';
import { ViewState } from '../components/ui';
import SimulationWarsView from '../components/SimulationWarsView';
import useSimulationWars from '../hooks/useSimulationWars';
import { readActiveState, resolveActiveState } from '../utils/activeStateUi';
import { useMultiplayer } from '../context/MultiplayerContext';

function WarsWorkspace({ simulationId }) {
  const desk = useUiModule('wars');
  const multiplayer = useMultiplayer();
  const isPlayer = multiplayer.usesSeats && Boolean(multiplayer.player);
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const active = resolveActiveState({ pathname: '', storedId: readActiveState(simulationId), ownedStates: multiplayer.ownedStates });
  const hasThreats = desk && isPlayer && Boolean(active);
  const { snapshot, isLoading, error, visibleWars, scopedWars, controls, modal, actions } = useSimulationWars(simulationId, { usesSeats: isPlayer, ownedStateIds, hasThreats });

  // Rat objavljuje država izabrana u gornjoj traci (REQ-SW-1392); posmatrač i igrač bez države vide zaključanu radnju.
  const declaring = multiplayer.usesSeats ? { stateId: active?.id ?? null, blocker: active ? null : 'Rat objavljuje samo igrač koji vodi državu.' } : null;

  // Učitavanje i greška sa ponovnim pokušajem kroz ViewState (REQ-SW-952, REQ-SW-958).
  return (
    <WarStyleScope desk={desk}>
      <ViewState isLoading={isLoading || multiplayer.isLoading} error={error || multiplayer.loadError} hasData={Boolean(snapshot && !multiplayer.isLoading)} onRetry={() => {
        if (multiplayer.loadError) multiplayer.reloadOwnership();
        if (error) actions.reload();
      }}
        loadingMessage="Učitavanje ratova…" errorTitle="Ratovi nisu dostupni">
        {() => (
          <SimulationWarsView
            snapshot={snapshot} desk={desk}
            visibleWars={visibleWars}
            scopedWars={scopedWars}
            playerId={multiplayer.player?.id ?? null} declaring={declaring} threatsStateId={hasThreats ? active.id : null}
            controls={controls}
            modal={modal}
            actions={actions}
          />
        )}
      </ViewState>
    </WarStyleScope>
  );
}

function SimulationWarsPage() {
  const { simulationId } = useParams();
  return <WarsWorkspace key={simulationId} simulationId={simulationId} />;
}

export default SimulationWarsPage;
