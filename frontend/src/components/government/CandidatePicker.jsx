import { useMemo, useState } from 'react';
import {
  appointmentWarning,
  formatStrength,
  ministryColor,
  ministryShortLabel,
  perkEffectText,
  rankCandidates
} from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';

function CandidateGives({ post, entry }) {
  const { candidate, matching, effectText, coordination } = entry;
  return (
    <div className={`gov-candidate-gives ${matching ? 'matching' : 'fallback'}`}>
      <span className="gov-candidate-gives-title">Kao {post.isPremier ? 'premijer' : 'ministar'} daje drzavi:</span>
      {post.isPremier && coordination ? <span>Jaca sve ministre za {formatStrength(coordination - 1)}</span> : null}
      {effectText ? <strong>{effectText}</strong> : <span className="muted-text">nista</span>}
      {!matching && !post.isPremier ? (
        <small>
          Njegov perk je za {ministryShortLabel(candidate.perkMinistry)}, pa ovde daje samo 1/3 osnovnog bonusa ministarstva.
          U pravom ministarstvu bi dao: {perkEffectText(candidate)}.
        </small>
      ) : null}
    </div>
  );
}

// Izbor ministra: najbolji kandidati prvi; za svakog perk sa nivoom i konkretno sta bi dao na ovoj funkciji.
function CandidatePicker({ record, post, busy, onPick, onBack }) {
  const [query, setQuery] = useState('');
  const ranked = useMemo(() => rankCandidates(record, post.post), [record, post.post]);
  const visible = ranked.filter(({ candidate }) => candidate.fullName.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <section className="gov-picker">
      <div className="gov-picker-head">
        <button type="button" className="button ghost" onClick={onBack}>← Nazad</button>
        <input type="search" placeholder="Trazi po imenu" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <p className="muted-text gov-picker-hint">
        Inzenjeri koji rade u drzavi, najbolji prvi. Bonus je pun od drugog poteza na funkciji (prvi potez pola).
      </p>
      <ul className="gov-picker-list">
        {visible.length === 0 ? <li className="muted-text">Nema kandidata.</li> : null}
        {visible.map((entry, index) => {
          const { candidate, matching } = entry;
          const warning = appointmentWarning(candidate, post.post);
          return (
            <li key={candidate.id} className={`gov-candidate ${matching ? 'matching' : ''}`}>
              <div className="gov-candidate-head">
                <EngineerAvatar engineer={candidate} />
                <span className="gov-picker-info">
                  <strong>{candidate.fullName}{index === 0 && !query ? <em> najbolji</em> : null}</strong>
                  <span className="gov-perk-badge" style={{ '--gov-color': ministryColor(candidate.perkMinistry) }}>
                    Perk {candidate.perkLabel} · nivo {candidate.perkLevel}/10
                  </span>
                </span>
                <button type="button" className="button primary" disabled={busy} onClick={() => onPick(candidate)}>Imenuj</button>
              </div>
              <CandidateGives post={post} entry={entry} />
              {warning ? <small className="gov-warning">{warning}</small> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default CandidatePicker;
