import { useState } from 'react';
import { formatEffect } from '../../utils/embassyUi';
import { GameButton } from '../ui';

// Diplomate u ambasadi i slanje inzenjera (REQ-SW-653).
function EmbassyDiplomats({ record, busy, onSend, onRecall }) {
  const [picked, setPicked] = useState('');
  const candidate = record.candidates.find((entry) => String(entry.engineerId) === picked) ?? record.candidates[0] ?? null;
  const freeSlots = Math.max(0, record.capacity - record.diplomats.length);

  return (
    <div className="embassy-section">
      <h4>Diplomate {record.diplomats.length} / {record.capacity}</h4>
      {record.diplomats.length ? (
        <ul className="embassy-list">
          {record.diplomats.map((person) => (
            <li key={person.engineerId}>
              <strong>{person.name}</strong>
              <span className="ui-muted">
                nv. {person.level}{person.perkLabel ? ` · ${person.perkLabel}` : ''} · {formatEffect(person.effect)} po potezu
                {person.isBreakIn ? ' (uhodava se, 50%)' : ''}
              </span>
              <GameButton size="small" disabled={busy} onClick={() => onRecall(person)}>Opozovi</GameButton>
            </li>
          ))}
        </ul>
      ) : <p className="ui-muted">U ambasadi nema diplomata, pa ona još ne popravlja odnos.</p>}
      {freeSlots === 0 ? <p className="ui-muted">Ambasada je puna. Veći nivo otvara još jedno mjesto.</p> : null}
      {freeSlots > 0 && !candidate ? <p className="ui-muted">Nemaš slobodnog inženjera. Inženjeri dolaze sa univerziteta.</p> : null}
      {freeSlots > 0 && candidate ? (
        <form className="embassy-row" onSubmit={(event) => {
          event.preventDefault();
          onSend(candidate);
          setPicked('');
        }}>
          <label className="embassy-field">
            <span>Inženjer</span>
            <select value={String(candidate.engineerId)} onChange={(event) => setPicked(event.target.value)}>
              {record.candidates.map((person) => (
                <option key={person.engineerId} value={person.engineerId}>
                  {person.name} · nv. {person.level}{person.perkLabel ? ` · ${person.perkLabel}` : ''} · {formatEffect(person.effect)}
                  {person.isEmployed ? ' · napušta fabriku' : ''}
                </option>
              ))}
            </select>
          </label>
          <GameButton type="submit" variant="primary" disabled={busy || Boolean(record.blocker)}>Pošalji diplomatu</GameButton>
        </form>
      ) : null}
    </div>
  );
}

export default EmbassyDiplomats;
