import { listReshuffleBlockers } from '../../../utils/candidateSupplyUi';
import { GameButton } from '../../ui';
import RetirementNote from '../RetirementNote';

// Rekonstrukcija vlade (REQ-SW-777, REQ-SW-917): igrac bira kandidate po resorima kao pri imenovanju ministra,
// izmjene ostaju nacrt i primjenjuju se jednom potvrdom. Razmak izmedju rekonstrukcija drzi server.
// Kad ne moze da pocne, navodi sve sto nedostaje (REQ-SW-1385).
function CabinetReshuffle({ record, government, reshuffle, startLabel = 'Rekonstruiši vladu' }) {
  const { minimum } = record.reshuffle;
  if (!reshuffle.active) {
    const blockers = listReshuffleBlockers(record);
    return (
      <div>
        <GameButton disabled={government.busy || blockers.length > 0} onClick={reshuffle.start}>
          {startLabel}
        </GameButton>
        {blockers.length ? <ul className="gov-blockers">{blockers.map((text) => <li key={text}>{text}</li>)}</ul> : null}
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
