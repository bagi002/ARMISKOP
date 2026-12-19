import { GameButton } from '../../ui';
import RetirementNote from '../RetirementNote';

// Rekonstrukcija vlade (REQ-SW-777, REQ-SW-917): igrac bira kandidate po resorima kao pri imenovanju ministra,
// izmjene ostaju nacrt i primjenjuju se jednom potvrdom. Razmak izmedju rekonstrukcija drzi server.
function CabinetReshuffle({ record, government, reshuffle }) {
  const { candidates, minimum, nextTurn } = record.reshuffle;
  const premier = record.posts.find(({ isPremier }) => isPremier);
  const occupied = record.posts.filter(({ isPremier, holder }) => !isPremier && holder);
  if (!premier?.holder || occupied.length < minimum) return null;

  const waiting = nextTurn != null && record.turnNumber < nextTurn;
  if (!reshuffle.active) {
    return (
      <div>
        <GameButton disabled={government.busy || waiting || candidates.length < minimum} onClick={reshuffle.start}>
          Rekonstruiši vladu
        </GameButton>
        {waiting ? <p className="so-note">Sljedeća rekonstrukcija je dostupna od poteza {nextTurn}.</p> : null}
        {!waiting && candidates.length < minimum ? <p className="so-note">Za rekonstrukciju su potrebna najmanje {minimum} slobodna kandidata.</p> : null}
      </div>
    );
  }

  const labelOf = (post) => record.posts.find((entry) => entry.post === post)?.label ?? post;
  return (
    <section className="gov-reshuffle" aria-label="Rekonstrukcija vlade">
      <p>Rekonstrukcija vlade: klikni resor ministra kog mijenjaš i izaberi kandidata. Izmjene se primjenjuju tek kad potvrdiš (najmanje {minimum}).</p>
      {reshuffle.entries.length === 0 ? <p className="so-note">Još nema izmjena.</p> : (
        <ul className="gov-reshuffle-changes">
          {reshuffle.entries.map(({ post, candidate }) => {
            const holder = record.posts.find((entry) => entry.post === post)?.holder;
            return (
              <li key={post}>
                <strong>{labelOf(post)}</strong>: {holder?.fullName} → {candidate.fullName}{' '}
                <GameButton variant="ghost" size="small" disabled={government.busy} onClick={() => reshuffle.remove(post)}>Ukloni</GameButton>
                {candidate.retirement?.warning ? <RetirementNote retirement={candidate.retirement} /> : null}
              </li>
            );
          })}
        </ul>
      )}
      {government.error ? <p role="alert">{government.error}</p> : null}
      <div className="gov-decision-actions">
        <GameButton variant="primary" disabled={government.busy || !reshuffle.canConfirm} onClick={reshuffle.confirm}>Rekonstruiši vladu</GameButton>
        <GameButton disabled={government.busy || reshuffle.entries.length === 0} onClick={reshuffle.reset}>Poništi izmjene</GameButton>
        <GameButton variant="ghost" disabled={government.busy} onClick={reshuffle.cancel}>Odustani</GameButton>
      </div>
    </section>
  );
}

export default CabinetReshuffle;
