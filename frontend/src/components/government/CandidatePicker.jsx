import { useMemo, useState } from 'react';
import { buildCandidateRows } from '../../utils/governmentCabinetUi';
import { appointmentWarning, formatStrength, ministryColor, ministryShortLabel, perkEffectText, rankCandidates } from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';
import { GameButton } from '../ui';
import RetirementNote from './RetirementNote';

function CandidateRow({ row, post, busy, onPick }) {
  const { candidate } = row;
  const warning = appointmentWarning(candidate, post.post);
  return (
    <li className={`gov-candidate${row.matching ? ' is-matching' : ''}${row.isBest ? ' is-best' : ''}`}>
      <EngineerAvatar engineer={candidate} />
      <span className="gov-candidate-who">
        <strong>{candidate.fullName}{row.isBest ? <em> najbolji</em> : null}</strong>
        <span className="gov-perk-badge" style={{ '--gov-color': ministryColor(candidate.perkMinistry) }}>Perk {candidate.perkLabel} · {row.level}/10</span>
      </span>
      <span className="gov-candidate-power" title="Snaga na ovoj funkciji u odnosu na najboljeg kandidata">
        <span className="gov-seat-bar"><span style={{ width: `${row.barPercent}%` }} /></span>
        <small><b>{row.strengthPercent}%</b> · {row.deltaText}</small>
      </span>
      <GameButton variant={row.isBest ? 'primary' : 'secondary'} size="small" disabled={busy} onClick={() => onPick(candidate)}>Imenuj</GameButton>
      <span className="gov-candidate-gives">
        {post.isPremier && row.coordination ? <>Jača sve ministre za {formatStrength(row.coordination - 1)} · </> : null}
        {row.effectText || 'ne daje bonus'}
        {!row.matching && !post.isPremier
          ? <small> Perk je za {ministryShortLabel(candidate.perkMinistry)}, ovdje daje 1/3 bonusa (u svom resoru: {perkEffectText(candidate)}).</small>
          : null}
      </span>
      <RetirementNote retirement={candidate.retirement} />
      {warning ? <small className="gov-warning">{warning}</small> : null}
    </li>
  );
}

// Izbor kandidata kao lista sa poredjenjem (REQ-SW-624): snaga na funkciji, razlika prema sadasnjem nosiocu i posljedica.
function CandidatePicker({ record, post, busy, onPick, onBack }) {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const candidates = record.candidates.filter((candidate) => !candidate.governmentPost
      || (post.isPremier && candidate.governmentStateId === record.state.id));
    return buildCandidateRows(rankCandidates({ ...record, candidates }, post.post), post);
  }, [record, post]);
  const visible = rows.filter(({ candidate }) => candidate.fullName.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <section className="gov-picker">
      <div className="gov-picker-head">
        <GameButton variant="ghost" size="small" disabled={busy} onClick={onBack}>← Nazad</GameButton>
        <input type="search" placeholder="Traži po imenu" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Traži kandidata" />
      </div>
      <p className="so-note">Inženjeri koji rade u državi, najjači za ovu funkciju prvi. Bonus je pun od drugog poteza na funkciji.</p>
      <ul className="gov-candidates">
        {visible.length === 0 ? <li className="so-note">Nema kandidata: inženjeri dolaze sa univerziteta i iz fabrika.</li> : null}
        {visible.map((row) => <CandidateRow key={row.candidate.id} row={row} post={post} busy={busy} onPick={onPick} />)}
      </ul>
    </section>
  );
}

export default CandidatePicker;
