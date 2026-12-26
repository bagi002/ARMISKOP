import { ministryColor, ministryShortLabel, perkEffectText } from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';
import RetirementNote from './RetirementNote';

// Sadašnji nosilac iznad kandidata (REQ-SW-1476): isti podaci i isti raspored kao kod kandidata, vidljiv i dok se lista pomjera.
function CurrentHolderRow({ post, row }) {
  if (!row) return null;
  const { holder } = row;
  return (
    <section className="gov-candidate gov-current" aria-label="Sadašnji nosilac">
      <EngineerAvatar engineer={holder} />
      <span className="gov-candidate-who">
        <strong>{holder.fullName}<em> sada na funkciji</em></strong>
        <span className="gov-perk-badge" style={{ '--gov-color': ministryColor(holder.perkMinistry) }}>Perk {holder.perkLabel} · {row.level}/10</span>
      </span>
      <span className="gov-candidate-power" title="Sadašnja snaga na ovoj funkciji">
        <span className="gov-seat-bar"><span style={{ width: `${row.barPercent}%` }} /></span>
        <small><b>{row.strengthPercent}%</b> · sadašnja snaga</small>
      </span>
      <span className="gov-candidate-gives">
        {row.coordinationText ? <>Jača sve ministre za {row.coordinationText} · </> : null}
        {row.effectText || 'ne daje bonus'}
        {!row.matching && !post.isPremier
          ? <small> Perk je za {ministryShortLabel(holder.perkMinistry)}, ovdje daje 1/3 bonusa (u svom resoru: {perkEffectText(holder)}).</small>
          : null}
        {row.isNew ? <small> Prvi potez na funkciji: za sada pola bonusa.</small> : null}
      </span>
      <small className="gov-candidate-service">Na funkciji od poteza {post.appointedTurn}</small>
      <RetirementNote retirement={holder.retirement} />
    </section>
  );
}

export default CurrentHolderRow;
