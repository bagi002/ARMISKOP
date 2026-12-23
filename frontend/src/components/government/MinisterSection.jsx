import { Link } from 'react-router-dom';
import { engineerPath } from '../../utils/educationUi';
import { formatStrength, ministryColor, perkEffectText } from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';
import { GameButton, GamePanel } from '../ui';
import CandidateShortage from './CandidateShortage';
import RetirementNote from './RetirementNote';

function ContributionText({ post }) {
  const { contribution, isPremier, coordination } = post;
  return (
    <ul className="gov-gives">
      {isPremier && coordination ? <li>Jača sve ministre za <strong>{formatStrength(coordination - 1)}</strong></li> : null}
      {contribution ? <li>{contribution.effectText}</li> : null}
      {contribution && !contribution.matching && !isPremier ? <li className="is-muted">Perk nije iz ovog ministarstva, pa daje samo 1/3 osnovnog bonusa.</li> : null}
      {contribution?.breakIn < 1 ? <li className="is-muted">Prvi potez na funkciji: za sada pola bonusa.</li> : null}
    </ul>
  );
}

// Nosilac funkcije (REQ-SW-624): ko je, kompetencija, sta daje drzavi i imenovanje/razrjesenje.
// onOpenPerson: prozor ministra ovdje pita za nesačuvane izmjene prije odlaska na dosije osobe (REQ-SW-1422).
// shortage: nema koga imenovati, pa je „Imenuj“ zaključano i razlog stoji ispod njega (REQ-SW-1385).
function MinisterSection({ simulationId, post, canEdit, busy, shortage = null, onAppoint, onDismiss, onOpenPerson }) {
  const { holder } = post;
  if (!holder) {
    return (
      <GamePanel className="gov-minister is-vacant" eyebrow="Nosilac" chamfered={false}>
        <p className="so-note">{post.isPremier ? 'Vlada nema premijera.' : 'Ministarstvo je prazno i ne daje bonus.'}</p>
        {canEdit ? <GameButton variant="primary" disabled={busy || Boolean(shortage)} title={shortage?.reason} onClick={onAppoint}>Imenuj</GameButton> : null}
        {canEdit ? <CandidateShortage shortage={shortage} /> : null}
      </GamePanel>
    );
  }
  const level = Number(holder.perkLevel) || 0;
  return (
    <GamePanel className="gov-minister" eyebrow="Nosilac" chamfered={false}>
      <div className="gov-minister-who">
        <EngineerAvatar engineer={holder} size="xl" />
        <div>
          <Link to={engineerPath(simulationId, holder.id)} className="gov-minister-name" onClick={onOpenPerson}>{holder.fullName}</Link>
          <span className="gov-perk-badge" style={{ '--gov-color': ministryColor(holder.perkMinistry) }}>Perk {holder.perkLabel} · nivo {level}/10</span>
          <span className="gov-seat-competence"><span className="gov-seat-bar"><span style={{ width: `${level * 10}%` }} /></span><small>kompetencija</small></span>
          <small className="gov-perk-meaning">{holder.perkLabel}: {perkEffectText(holder)}</small>
          <small className="so-note">na funkciji od poteza {post.appointedTurn}</small>
          <RetirementNote retirement={holder.retirement} />
        </div>
      </div>
      <span className="ui-eyebrow">Daje državi</span>
      <ContributionText post={post} />
      {canEdit && post.isPremier ? (
        <div className="gov-minister-actions">
          <GameButton disabled={busy || Boolean(shortage)} title={shortage?.reason} onClick={onAppoint}>Promijeni</GameButton>
          <GameButton variant="ghost" disabled={busy} onClick={onDismiss}>Razriješi</GameButton>
          <CandidateShortage shortage={shortage} />
        </div>
      ) : null}
    </GamePanel>
  );
}

export default MinisterSection;
