import { forwardRef } from 'react';
import { describeSeat } from '../../utils/partyEntryUi';
import { Chip } from '../ui';

// Jedno mjesto na izboru igrača: cijeli red je dugme, a stanje mjesta, prisustvo i radnja su odvojeni tekstovi.
const SeatRow = forwardRef(function SeatRow({ seat, states, isSelected, isTaking, onSelect, onTake }, ref) {
  const view = describeSeat(seat, states);
  return (
    <li>
      <button ref={ref} type="button" className={`pe-row pe-seat is-${view.state}${isSelected ? ' is-selected' : ''}`}
        style={seat.color ? { '--pe-player': seat.color } : undefined} aria-busy={isTaking || undefined}
        onFocus={onSelect} onClick={() => onTake(seat)}>
        <span className="pe-player">
          <span className="pe-player-name">{seat.name}</span>
          <span className="pe-player-states">{view.statesText}</span>
        </span>
        <span className="pe-presence">
          <Chip tone={view.tone}>{view.label}</Chip>
          <span>{view.presence}</span>
        </span>
        <span className="pe-action">{isTaking ? 'Ulazak…' : view.action}</span>
        {view.note ? <span className="pe-note">{view.note}</span> : null}
      </button>
    </li>
  );
});

export default SeatRow;
