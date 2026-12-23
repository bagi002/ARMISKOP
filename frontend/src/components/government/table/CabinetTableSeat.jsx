import { GameButton } from '../../ui';

// Jedno mjesto za stolom: inicijali u boji resora, funkcija, ime i jedna oznaka stanja (REQ-SW-1421).
// U zamjeni ministara biraju se samo ministri na dužnosti; ostala mjesta su zaključana.
function CabinetTableSeat({ seat, canPick, locked, shortage, onOpen, onPick }) {
  return (
    <li className={`ks-table-seat at-${seat.index}${seat.vacant ? ' is-vacant' : ''}${seat.drafted ? ' is-drafted' : ''}`} style={{ '--gov-color': seat.color }}>
      <GameButton data-post={seat.key} aria-label={seat.ariaLabel} title={seat.hint} disabled={locked} onClick={() => onOpen(seat)}>
        <span className="ks-table-initials" aria-hidden="true">
          {seat.vacant ? '–' : seat.initials}
          {seat.count ? <b>{seat.count}</b> : null}
        </span>
        <span className="ks-table-person">
          <span className="ks-table-role">{seat.title}</span>
          <strong>{seat.person}</strong>
          <small className={`ks-tone-${seat.mark.tone}`}>{seat.mark.text}</small>
        </span>
      </GameButton>
      {canPick ? (
        <GameButton size="small" className="ks-table-appoint" disabled={Boolean(shortage)} title={shortage?.reason}
          aria-label={`Imenuj: ${seat.title}`} onClick={() => onPick(seat.key)}>Imenuj</GameButton>
      ) : null}
    </li>
  );
}

export default CabinetTableSeat;
