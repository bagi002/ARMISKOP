import { useEffect } from 'react';
import { describeLobby } from '../../../../shared/game/lobbyStatus.js';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useLobby from '../../hooks/useLobby';
import { Chip, GameButton } from '../ui';

const START_DELAY_MS = 1500;

// Cekaonica partije sa vise igraca (REQ-SW-617): svaki igrac ucita partiju (novu ili "Nastavi") i zauzme svoje
// sjediste; partija krece za sve tek kada su sva sjedista zauzeta sa posebnih racunara.
function MultiplayerLobby({ onStart }) {
  const { simulationId, player, statesOfPlayer, leaveSeat } = useMultiplayer();
  const { lobby, error } = useLobby(simulationId, true);
  const isComplete = Boolean(lobby?.isComplete);

  useEffect(() => {
    if (!isComplete) return undefined;
    const timer = setTimeout(onStart, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isComplete, onStart]);

  return (
    <section className="seat-picker lobby" aria-labelledby="lobby-title">
      <header className="mm-screen-head">
        <span className="ui-eyebrow">Cekaonica · ti si {player?.name}</span>
        <h2 id="lobby-title">Cekamo sve igrace</h2>
        <p>Partija krece kada svaki igrac na svom racunaru ucita ovu partiju i izabere svoje sjediste.</p>
      </header>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      <p className={`lobby-status${isComplete ? ' is-complete' : ''}`} role="status" aria-live="polite">{describeLobby(lobby)}</p>
      <div className="seat-picker-grid">
        {(lobby?.seats ?? []).map((seat) => (
          <div key={seat.id} className={`seat-card lobby-seat${seat.present ? ' is-present' : ' is-missing'}`} style={{ '--seat-color': seat.color ?? '#888888' }}>
            <span className="seat-card-name">{seat.name}</span>
            <span className="seat-card-states">{statesOfPlayer(seat.id).map((state) => state.name).join(', ') || 'Bez drzava'}</span>
            <Chip tone={seat.isMe ? 'gold' : seat.present ? 'green' : 'red'}>{seat.isMe ? 'Ti' : seat.present ? 'Prisutan' : 'Ceka se'}</Chip>
          </div>
        ))}
      </div>
      <div className="lobby-actions">
        <GameButton variant="ghost" onClick={leaveSeat}>‹ Promijeni sjediste</GameButton>
        <GameButton to="/simulations" variant="ghost">Ucitaj drugu partiju</GameButton>
      </div>
    </section>
  );
}

export default MultiplayerLobby;
