import { useEffect, useLayoutEffect } from 'react';
import useUiModule from '../../hooks/useUiModule';
import EntryLoadingStatus from '../home/EntryLoadingStatus';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { rememberLastSimulation } from '../../utils/continueSimulationUi';
import { describeLostSeat } from '../../utils/partyEntryUi';
import { holdUiVariant } from '../../utils/uiVariant';
import { ErrorState, GameButton, LoadingState } from '../ui';
import MultiplayerLobby from './MultiplayerLobby';
import MultiplayerSeatPicker from './MultiplayerSeatPicker';
import PartyEntryFrame from './PartyEntryFrame';

const LIBRARY_LINK = <GameButton to="/simulations" variant="ghost">Učitaj drugu partiju</GameButton>;

function LoadFailed({ multiplayer }) {
  return (
    <PartyEntryFrame title="Partija nije učitana">
      <ErrorState title="Podaci partije nisu stigli" message={multiplayer.loadError} onRetry={multiplayer.reloadOwnership}
        isRetrying={multiplayer.isReloading} action={LIBRARY_LINK} />
    </PartyEntryFrame>
  );
}

// Samostalna igra: greška zauzimanja i mjesto koje je preuzeo drugi računar imaju razlog i radnju.
function ClaimFailed({ multiplayer }) {
  const { autoSeatError, claimAutoSeat, isClaimingSeat, lostSeat, mode, simulationName } = multiplayer;
  return (
    <PartyEntryFrame simulationName={simulationName} mode={mode} title={lostSeat ? 'Partija je otvorena na drugom računaru' : 'Ulazak nije uspio'}>
      <ErrorState
        title={autoSeatError ? 'Tvoje mjesto nije zauzeto' : 'Mjesto je preuzeto'}
        message={autoSeatError || describeLostSeat(lostSeat, true)}
        onRetry={claimAutoSeat}
        retryLabel={lostSeat ? 'Preuzmi mjesto' : 'Pokušaj ponovo'}
        isRetrying={isClaimingSeat}
        action={LIBRARY_LINK}
      />
    </PartyEntryFrame>
  );
}

// Samostalan ulaz u partiju prije HUD-a (REQ-SW-962, REQ-SW-1309), uključujući direktne linkove.
function PartyEntry({ phase, onStart }) {
  const multiplayer = useMultiplayer();
  const desk = useUiModule('entry');
  const { mode, simulationId, simulationName } = multiplayer;
  useLayoutEffect(() => holdUiVariant('atlas'), []);
  // "Nastavi" pamti partiju čim je otvorena, i kad igrač izađe iz čekaonice.
  useEffect(() => {
    if (simulationId && mode) rememberLastSimulation(simulationId, mode);
  }, [mode, simulationId]);

  if (phase === 'load-failed') return <LoadFailed multiplayer={multiplayer} />;
  if (phase === 'claim-failed') return <ClaimFailed multiplayer={multiplayer} />;
  if (phase === 'seats') return <MultiplayerSeatPicker />;
  if (phase === 'lobby') return <MultiplayerLobby onStart={onStart} />;
  const claiming = phase === 'claim';
  const message = claiming ? 'Učitavamo tvoju državu…' : 'Učitavanje partije…';
  return (
    <PartyEntryFrame simulationName={simulationName} mode={mode} title="Ulazak u partiju">
      {desk ? <EntryLoadingStatus message={message}>{claiming ? null : LIBRARY_LINK}</EntryLoadingStatus> : <LoadingState message={message} />}
    </PartyEntryFrame>
  );
}

export default PartyEntry;
