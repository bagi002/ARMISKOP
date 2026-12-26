import { useMemo, useState } from 'react';
import { ENGINEER_CAREER_TURNS } from '../../../../shared/education/engineerPolicy.js';
import {
  EMPTY_FILTER, describeServedTurns, filterCandidateRows, isCandidateFilterActive, normalizeCandidateFilter, readCandidateFilter, writeCandidateFilter
} from '../../utils/candidateFilterUi';
import { buildCandidateRows, buildHolderRow } from '../../utils/governmentCabinetUi';
import { describeCandidateShortage, listAppointable } from '../../utils/candidateSupplyUi';
import { appointmentWarning, formatStrength, ministryColor, ministryShortLabel, perkEffectText, rankCandidates } from '../../utils/governmentUi';
import { EngineerAvatar } from '../education/EducationBadges';
import { GameButton } from '../ui';
import CandidateShortage from './CandidateShortage';
import CurrentHolderRow from './CurrentHolderRow';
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
      {describeServedTurns(candidate) ? <small className="gov-candidate-service">{describeServedTurns(candidate)}</small> : null}
      <RetirementNote retirement={candidate.retirement} />
      {row.samePerk ? <small className="gov-same-perk">{row.samePerk}</small> : null}
      {warning ? <small className="gov-warning">{warning}</small> : null}
    </li>
  );
}

// Izbor kandidata kao lista sa poredjenjem (REQ-SW-624): snaga na funkciji, razlika prema sadasnjem nosiocu i posljedica.
// Filteri staza i perka resora (REQ-SW-1313) se pamte za sljedece imenovanje.
function CandidatePicker({ record, post, busy, onPick, onBack }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(readCandidateFilter);
  const ranked = useMemo(() => rankCandidates({ ...record, candidates: listAppointable(record, post) }, post.post), [record, post]);
  const rows = useMemo(() => buildCandidateRows(ranked, post), [ranked, post]);
  const shortage = record.candidatesTaken ? null : describeCandidateShortage(record, post);
  const visible = filterCandidateRows(rows, { ...filter, query }, { isPremier: post.isPremier });
  const isFiltered = isCandidateFilterActive(filter, { isPremier: post.isPremier });
  const updateFilter = (change) => {
    const next = normalizeCandidateFilter({ ...filter, ...change });
    setFilter(next);
    writeCandidateFilter(next);
  };

  return (
    <section className="gov-picker">
      <div className="gov-picker-head">
        <GameButton variant="ghost" size="small" disabled={busy} onClick={onBack}>← Nazad</GameButton>
        <input type="search" placeholder="Traži po imenu" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Traži kandidata" />
      </div>
      <div className="gov-picker-filters" role="group" aria-label="Filteri kandidata">
        <label className="gov-picker-filter">
          <span>Staž najviše</span>
          <input type="number" min={0} max={ENGINEER_CAREER_TURNS} placeholder="bilo koji" aria-label="Najveći staž kandidata u potezima"
            value={filter.maxServedTurns ?? ''} onChange={(event) => updateFilter({ maxServedTurns: event.target.value })} />
          <span>poteza</span>
        </label>
        {post.isPremier ? null : (
          <label className="gov-decision-check">
            <input type="checkbox" checked={filter.onlyMatching} onChange={(event) => updateFilter({ onlyMatching: event.target.checked })} />
            <span>Samo perk ovog resora</span>
          </label>
        )}
        <small className="gov-picker-count" role="status">Prikazano {visible.length} od {rows.length}</small>
        {isFiltered ? <GameButton variant="ghost" size="small" onClick={() => updateFilter(EMPTY_FILTER)}>Poništi filtere</GameButton> : null}
      </div>
      <p className="so-note">
        Inženjeri koji rade u državi, najjači za ovu funkciju prvi. Bonus je pun od drugog poteza na funkciji.
        Karijera traje {ENGINEER_CAREER_TURNS} poteza od diplome, pa duži staž znači raniju penziju.
      </p>
      <CurrentHolderRow post={post} row={buildHolderRow(ranked, post)} />
      <ul className="gov-candidates">
        {visible.length === 0 && rows.length > 0 ? <li className="so-note">Nijedan kandidat ne prolazi filtere.</li> : null}
        {rows.length === 0 ? (
          <li>{shortage ? <CandidateShortage shortage={shortage} /> : <span className="so-note">Svi slobodni kandidati su već izabrani za druga mjesta.</span>}</li>
        ) : null}
        {visible.map((row) => <CandidateRow key={row.candidate.id} row={row} post={post} busy={busy} onPick={onPick} />)}
      </ul>
    </section>
  );
}

export default CandidatePicker;
