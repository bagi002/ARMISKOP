import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSeats } from '../../api/simulationMultiplayerApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { describeSeatClaim } from '../../../../shared/game/seatClaim.js';
import { Chip, ConfirmDialog, GameButton, LoadingState } from '../ui';

const SEAT_POLL_MS = 4000;
const NO_SEATS = Object.freeze([]);

function useSeats(simulationId) {
  const [seats, setSeats] = useState(null);
  const load = useCallback(() => fetchSeats(simulationId).then(setSeats).catch(() => setSeats((current) => current ?? [])), [simulationId]);
  useEffect(() => {
    load();
    const timer = setInterval(load, SEAT_POLL_MS);
    return () => clearInterval(timer);
  }, [load]);
  return seats;
}

// Ekran "Izaberi komandanta" (REQ-SW-583): kartice igraca (boja, ime, drzave) sa oznakom slobodno/zauzeto;
// strelice biraju, Enter zauzima; aktivno tudje sjediste trazi potvrdu "Ipak udji".
function MultiplayerSeatPicker() {
  const { simulationId, chooseSeat, statesOfPlayer, seatNotice } = useMultiplayer();
  const seats = useSeats(simulationId);
  const [busySeat, setBusySeat] = useState(null);
  const [error, setError] = useState('');
  const cardRefs = useRef([]);

  const take = useCallback(async (seat, force = false) => {
    setError('');
    try {
      await chooseSeat(seat.id, { force });
    } catch (claimError) {
      if (claimError.code === 'seat_busy') setBusySeat(seat);
      else setError(claimError.message);
    }
  }, [chooseSeat]);

  const items = seats ?? NO_SEATS;
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(busySeat ? NO_SEATS : items, { onActivate: (seat) => take(seat) });
  useEffect(() => {
    cardRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex, items]);

  return (
    <section className="seat-picker" aria-labelledby="seat-picker-title">
      <header className="mm-screen-head">
        <span className="ui-eyebrow">Partija sa igracima</span>
        <h2 id="seat-picker-title">Izaberi komandanta</h2>
        <p>Upravljaces samo drzavama, vojskama i gradovima izabranog igraca. Izbor se pamti na ovom racunaru.</p>
      </header>
      {seatNotice ? <p className="form-message error" role="alert">{seatNotice}</p> : null}
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {seats === null ? <LoadingState message="Ucitavanje sjedista..." /> : (
        <div className="seat-picker-grid">
          {items.map((seat, index) => (
            <button key={seat.id} type="button" ref={(element) => { cardRefs.current[index] = element; }}
              className={`seat-card${index === selectedIndex ? ' is-selected' : ''} is-${seat.claim.state}`}
              style={{ '--seat-color': seat.color ?? '#888888' }} onMouseEnter={() => setSelectedIndex(index)} onClick={() => take(seat)}>
              <span className="seat-card-name">{seat.name}</span>
              <span className="seat-card-states">{statesOfPlayer(seat.id).map((state) => state.name).join(', ') || 'Bez drzava'}</span>
              <Chip tone={seat.claim.state === 'busy' ? 'red' : seat.claim.state === 'mine' ? 'gold' : 'green'}>{describeSeatClaim(seat.claim)}</Chip>
            </button>
          ))}
        </div>
      )}
      <GameButton to="/simulations" variant="ghost">‹ Ucitaj drugu partiju</GameButton>
      <ConfirmDialog
        isOpen={Boolean(busySeat)}
        title="Sjediste je zauzeto"
        message={busySeat ? `Igrac "${busySeat.name}" je aktivan na drugom racunaru. Ako udjes, taj racunar gubi sjediste.` : ''}
        confirmLabel="Ipak udji"
        tone="red"
        onConfirm={() => { const seat = busySeat; setBusySeat(null); take(seat, true); }}
        onCancel={() => setBusySeat(null)}
      />
    </section>
  );
}

export default MultiplayerSeatPicker;
