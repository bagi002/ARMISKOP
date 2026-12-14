import { useMemo, useState } from 'react';
import { formatStrength, rankCandidates } from '../../../utils/governmentUi';
import { GameButton, GameModal } from '../../ui';

// Kandidati za resor, najjaci prvi, uz ono sto igrac poredi prije potvrde.
function optionText({ candidate, strength }) {
  return `${candidate.fullName} · snaga ${formatStrength(strength)} · ${candidate.perkLabel} ${candidate.perkLevel}/10 · penzija za ${candidate.remainingTurns}`;
}

// Rekonstrukcija vlade (REQ-SW-777): najmanje dva nova ministra u jednoj potvrdi, razmak izmedju rekonstrukcija drzi server.
function CabinetReshuffle({ record, government }) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState({});
  const [confirmed, setConfirmed] = useState(false);
  const { candidates, minimum, nextTurn } = record.reshuffle;
  const ranked = useMemo(() => Object.fromEntries(record.posts.filter(({ holder, isPremier }) => holder && !isPremier)
    .map(({ post }) => [post, rankCandidates({ ...record, candidates: record.reshuffle.candidates }, post)])), [record]);
  const premier = record.posts.find(({ isPremier }) => isPremier);
  const ministers = record.posts.filter(({ isPremier }) => !isPremier);
  const occupied = ministers.filter(({ holder }) => holder);
  if (!premier?.holder || occupied.length < minimum) return null;

  const waiting = nextTurn != null && record.turnNumber < nextTurn;
  const assignments = Object.entries(selection).filter(([, id]) => id !== '').map(([post, engineerId]) => ({
    post, engineerId: Number(engineerId)
  }));

  const start = () => {
    setSelection({});
    setConfirmed(false);
    setOpen(true);
  };

  const confirm = async () => {
    if (await government.reshuffle(assignments)) {
      setOpen(false);
      setConfirmed(true);
    }
  };

  return (
    <div>
      <GameButton disabled={government.busy || waiting || candidates.length < minimum} onClick={start}>
        Rekonstruiši vladu
      </GameButton>
      {waiting ? <p className="so-note">Sljedeća rekonstrukcija je dostupna od poteza {nextTurn}.</p> : null}
      {!waiting && candidates.length < minimum ? <p className="so-note">Za rekonstrukciju su potrebna najmanje {minimum} slobodna kandidata.</p> : null}
      {confirmed ? <p role="status">Potvrđen je novi sastav vlade.</p> : null}
      {open ? (
        <GameModal isOpen title="Novi sastav vlade" onClose={government.busy ? undefined : () => setOpen(false)}>
          <div className="gov-decision-actions has-fields">
            <p>Premijer {premier.holder.fullName}. Izaberi najmanje {minimum} nova ministra.</p>
            {ministers.map(({ post, label, holder }) => (
              <label className="gov-decision-field" key={post}>
                <span>{label}</span>
                {holder ? (
                  <select value={selection[post] ?? ''} disabled={government.busy}
                    onChange={(event) => setSelection((previous) => ({ ...previous, [post]: event.target.value }))}>
                    <option value="">{holder.fullName} (ostaje)</option>
                    {ranked[post].filter(({ candidate }) => !assignments.some((entry) => entry.post !== post && entry.engineerId === candidate.id))
                      .map((row) => <option key={row.candidate.id} value={row.candidate.id}>{optionText(row)}</option>)}
                  </select>
                ) : <span>Upražnjeno</span>}
              </label>
            ))}
            {government.error ? <p role="alert">{government.error}</p> : null}
            <GameButton variant="primary" disabled={government.busy || assignments.length < minimum} onClick={confirm}>
              Potvrdi novi sastav
            </GameButton>
          </div>
        </GameModal>
      ) : null}
    </div>
  );
}

export default CabinetReshuffle;
