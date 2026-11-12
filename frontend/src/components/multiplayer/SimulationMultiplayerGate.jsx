import { useMultiplayer } from '../../context/MultiplayerContext';
import MultiplayerBar from './MultiplayerBar';
import MultiplayerSeatPicker from './MultiplayerSeatPicker';

// Obicna simulacija se prikazuje bez izmena; multiplayer prvo trazi izbor igraca.
function SimulationMultiplayerGate({ children }) {
  const multiplayer = useMultiplayer();
  if (multiplayer.isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje simulacije...</p>
      </section>
    );
  }
  if (!multiplayer.isMultiplayer) return children;
  if (!multiplayer.player) return <MultiplayerSeatPicker />;
  return (
    <>
      <MultiplayerBar />
      {children}
    </>
  );
}

export default SimulationMultiplayerGate;
