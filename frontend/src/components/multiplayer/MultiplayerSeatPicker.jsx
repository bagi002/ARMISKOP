import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';

function MultiplayerSeatPicker() {
  const { players, chooseSeat } = useMultiplayer();
  return (
    <section className="panel-card multiplayer-seat-picker">
      <h1>Kao koji igrac ulazis?</h1>
      <p className="muted-text">
        Ovo je multiplayer simulacija. Izaberi svoje mesto; upravljaces samo drzavama, vojskama i gradovima tog igraca.
        Izbor se pamti na ovom racunaru.
      </p>
      <div className="multiplayer-seat-grid">
        {players.map((player) => (
          <button key={player.id} type="button" className="multiplayer-seat-card" onClick={() => chooseSeat(player.id)}>
            <span className="multiplayer-player-dot" style={{ background: player.color ?? '#888' }} aria-hidden="true" />
            <strong>{player.name}</strong>
          </button>
        ))}
      </div>
      <Link to="/simulations" className="button secondary">Nazad na pregled simulacija</Link>
    </section>
  );
}

export default MultiplayerSeatPicker;
