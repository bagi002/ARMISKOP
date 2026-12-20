import { Chip } from '../../ui';

// Jedno mjesto u semi vlade (REQ-SW-624): okrugli portret sa inicijalima u boji resora i ikonom, funkcija, ime
// i tanka traka kompetencije; oznaka AI/igrac samo u GM. Prazno mjesto je isprekidan krug sa "+" i "Imenuj".
function CabinetSeatCard({ seat, canEdit, onOpen }) {
  const classes = ['gov-seat', seat.isPremier ? 'is-premier' : '', seat.vacant ? 'is-vacant' : ''].filter(Boolean).join(' ');
  const tooltip = [seat.label, seat.vacant ? 'prazno' : seat.name, seat.style, seat.effect, seat.retirement?.text].filter(Boolean).join(' · ');
  const ariaLabel = [`${seat.label}: ${seat.vacant ? 'prazno' : seat.name}`, seat.retirement?.text].filter(Boolean).join('. ');
  return (
    <button type="button" className={classes} style={{ '--gov-color': seat.color }} title={tooltip}
      data-post={seat.key} onClick={() => onOpen(seat.key, { pick: seat.vacant && canEdit })} aria-label={ariaLabel}>
      <span className="gov-seat-avatar" aria-hidden="true">
        {seat.vacant ? '+' : seat.initials}
        <i>{seat.icon}</i>
      </span>
      <span className="gov-seat-role">{seat.role}</span>
      <strong className="gov-seat-name">{seat.vacant ? (canEdit ? 'Imenuj' : 'Prazno') : seat.name}</strong>
      {seat.competence ? (
        <span className="gov-seat-bar" title={`Kompetencija ${seat.competence.text}`}><span style={{ width: `${seat.competence.percent}%` }} /></span>
      ) : null}
      {seat.retirement ? <Chip tone="gold">{seat.retirement.label}</Chip> : null}
      {seat.control ? <Chip tone={seat.control.tone}>{seat.control.label}</Chip> : null}
    </button>
  );
}

export default CabinetSeatCard;
