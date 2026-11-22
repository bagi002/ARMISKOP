import { useCallback, useState } from 'react';
import { needsLobby } from '../../../../shared/game/lobbyStatus.js';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { hasEnteredLobby, markLobbyEntered } from '../../utils/lobbyEntryUi';
import MultiplayerBar from './MultiplayerBar';
import MultiplayerLobby from './MultiplayerLobby';
import MultiplayerSeatPicker from './MultiplayerSeatPicker';
import LoadingState from '../ui/LoadingState';

// Obicna simulacija se prikazuje bez izmena; multiplayer prvo trazi izbor igraca, a partija sa vise igraca
// i cekaonicu dok svi ne zauzmu svoja sjedista (REQ-SW-617).
function SimulationMultiplayerGate({ children }) {
  const multiplayer = useMultiplayer();
  const { simulationId, player } = multiplayer;
  const [, setEnteredVersion] = useState(0);
  const enter = useCallback(() => {
    if (!player) return;
    markLobbyEntered(simulationId, player.id);
    setEnteredVersion((version) => version + 1);
  }, [simulationId, player]);

  if (multiplayer.isLoading) {
    return (
      <section className="panel-card">
        <LoadingState message="Ucitavanje simulacije..." />
      </section>
    );
  }
  if (!multiplayer.usesSeats) return children;
  // Single player nema izbor sjedista: provider ga zauzima sam (REQ-SW-580).
  if (!player && multiplayer.autoSeat) {
    return <section className="panel-card"><p className="muted-text">Preuzimanje komande...</p></section>;
  }
  if (!player) return <MultiplayerSeatPicker />;
  if (needsLobby(multiplayer) && !hasEnteredLobby(simulationId, player.id)) return <MultiplayerLobby onStart={enter} />;
  return (
    <>
      <MultiplayerBar />
      {children}
    </>
  );
}

export default SimulationMultiplayerGate;
