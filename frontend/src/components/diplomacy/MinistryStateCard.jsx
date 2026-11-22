import StateOwnerChip from '../StateOwnerChip';
import { Chip, GameButton } from '../ui';

// Kartica drzave u Ministarstvu spoljnih poslova (REQ-SW-591): traka u boji drzave, odnos prema
// izabranoj drzavi; link "Odnosi" (svoja) ili "Pregled" (tudja, REQ-SW-615).
function MinistryStateCard({ card, dossierPath, linkLabel = 'Odnosi' }) {
  return (
    <li className={`ministry-card is-${card.tone}`} style={{ '--state-color': card.color ?? 'var(--ui-line)' }}>
      <div className="ministry-card-head">
        <span className="ministry-card-swatch" aria-hidden="true" />
        <strong className="ministry-card-name">{card.name}</strong>
        <StateOwnerChip stateId={card.id} />
        {card.isConfederation ? <Chip tone="gold">Konf.</Chip> : null}
      </div>
      <div className="ministry-card-relation">
        <span className="ministry-card-value">{card.valueLabel}</span>
        <Chip tone={card.tone}>{card.levelLabel}</Chip>
      </div>
      <div className="ministry-card-meter" aria-hidden="true">
        <span style={{ width: `${Math.abs(card.value) / 2}%`, [card.value >= 0 ? 'left' : 'right']: '50%' }} />
      </div>
      <div className="ministry-card-foot">
        <span className="ministry-card-rep">rep. {card.reputation}</span>
        {card.treaties.map((label) => <Chip key={label} tone="blue">{label}</Chip>)}
        {dossierPath ? <GameButton size="small" variant="ghost" to={dossierPath}>{linkLabel}</GameButton> : null}
      </div>
    </li>
  );
}

export default MinistryStateCard;
