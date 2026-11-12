import { Link } from 'react-router-dom';
import { engineerPath } from '../../utils/educationUi';
import { formatStrength, ministryColor, perkEffectText } from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';

function ContributionText({ post }) {
  const { contribution, isPremier, coordination } = post;
  return (
    <ul className="gov-gives">
      {isPremier && coordination ? <li>Jaca sve ministre za <strong>{formatStrength(coordination - 1)}</strong></li> : null}
      {contribution ? <li>{contribution.effectText}</li> : null}
      {contribution && !contribution.matching && !isPremier ? <li className="muted">Perk nije iz ovog ministarstva, pa daje samo 1/3 osnovnog bonusa.</li> : null}
      {contribution?.breakIn < 1 ? <li className="muted">Prvi potez na funkciji: za sada pola bonusa.</li> : null}
    </ul>
  );
}

// Ko je na funkciji, sta daje drzavi i akcije imenovanja/razresenja.
function MinisterSection({ simulationId, post, canEdit, busy, onAppoint, onDismiss }) {
  const { holder } = post;
  if (!holder) {
    return (
      <section className="gov-drawer-card gov-minister empty">
        <p>{post.isPremier ? 'Vlada nema premijera.' : 'Ministarstvo je prazno i ne daje bonus.'}</p>
        {canEdit ? <button type="button" className="button primary" disabled={busy} onClick={onAppoint}>Imenuj</button> : null}
      </section>
    );
  }
  return (
    <section className="gov-drawer-card gov-minister">
      <div className="gov-minister-who">
        <EngineerAvatar engineer={holder} size="xl" />
        <div>
          <Link to={engineerPath(simulationId, holder.id)} className="gov-minister-name">{holder.fullName}</Link>
          <span className="gov-perk-badge" style={{ '--gov-color': ministryColor(holder.perkMinistry) }}>
            Perk {holder.perkLabel} · nivo {holder.perkLevel}/10
          </span>
          <small className="gov-perk-meaning">{holder.perkLabel}: {perkEffectText(holder)}</small>
          <small className="muted-text">na funkciji od poteza {post.appointedTurn}</small>
        </div>
      </div>
      <div>
        <h4 className="gov-drawer-label">Daje drzavi</h4>
        <ContributionText post={post} />
      </div>
      {canEdit ? (
        <div className="gov-minister-actions">
          <button type="button" className="button secondary" disabled={busy} onClick={onAppoint}>Promeni</button>
          <button type="button" className="button ghost" disabled={busy} onClick={onDismiss}>Razresi</button>
        </div>
      ) : null}
    </section>
  );
}

export default MinisterSection;
