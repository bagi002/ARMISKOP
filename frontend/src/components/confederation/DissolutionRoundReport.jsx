import { formatTurnDate } from '../../utils/procurementUi';
import { ASSIGNMENTS, assignmentKey, describeAssignment } from './dissolutionTermsUi';

const STATUS = {
  voting: 'Glasanje', superseded: 'Zamijenjeno kontra-ponudom', rejected: 'Odbijeno',
  expired: 'Isteklo', cancelled: 'Otkazano', canceled: 'Otkazano', vetoed: 'Oboreno vetom', applied: 'Primijenjeno'
};

function DissolutionRoundReport({ round }) {
  const { terms, inventory, members, tally } = round;
  const nameOf = (id) => members.find(({ stateId }) => stateId === id)?.name ?? `#${id}`;
  return (
    <>
      <p>Predlagač: {nameOf(round.proposerId)} · Pravni nasljednik: {nameOf(terms.successorId)}</p>
      {round.note ? <blockquote>{round.note}</blockquote> : null}
      <p>Za {tally.yes}, protiv {tally.no}, bez glasa {tally.open}. Potrebno {tally.needed} od {tally.total} poslanika.</p>
      <ul>
        {members.map(({ stateId, seats }) => (
          <li key={stateId}>{nameOf(stateId)} ({seats}) · {{ yes: 'za', no: 'protiv' }[round.votes[stateId]] ?? 'čeka se glas'}</li>
        ))}
      </ul>
      {round.outcome?.vetoBy ? <p>Veto je podnijela članica {nameOf(round.outcome.vetoBy)}.</p> : null}
      {terms.treasury.length ? (
        <p>Trezor: {terms.treasury.map(({ memberId, percent }) => `${nameOf(memberId)} ${percent}%`).join(', ')}.</p>
      ) : null}
      {Object.entries(ASSIGNMENTS).map(([key, label]) => {
        if (!terms[key].length) return null;
        const items = new Map(inventory[key].map((item) => [assignmentKey(item), item]));
        return (
          <details key={key}>
            <summary>{label} ({terms[key].length})</summary>
            <ul>
              {terms[key].map((row) => {
                const item = items.get(assignmentKey(row));
                const name = item ? describeAssignment(key, item) : `#${row.id}`;
                const details = key === 'armies' ? ` · novi naziv: ${row.name}` : key === 'weapons' ? ` · ${row.quantity} kom.` : '';
                return <li key={`${assignmentKey(row)}-${row.memberId}`}>{name} → {nameOf(row.memberId)}{details}</li>;
              })}
            </ul>
          </details>
        );
      })}
      {terms.clauses ? <p>Dodatne odredbe: {terms.clauses}</p> : null}
      <p>Stavke bez pojedinačne raspodjele preuzima pravni nasljednik.</p>
    </>
  );
}


// Stare partije imaju samo potez ponude. Označi ga da se ne čita kao datum primjene.
function describeDissolutionRound(round, timeline) {
  const appliedTurn = round.status === 'applied' ? round.outcome?.appliedTurn : null;
  const turn = appliedTurn ?? round.turn;
  const dated = [timeline?.turn, timeline?.year, timeline?.month].every(Number.isInteger) && Number.isInteger(turn);
  const date = dated ? formatTurnDate(turn, timeline) : (Number.isInteger(turn) ? `potez ${turn}` : 'datum nije evidentiran');
  const label = appliedTurn == null ? 'Ponuda' : 'Primjena';
  return `${STATUS[round.status] ?? 'Završeno'} · ${label} ${date}`;
}

export default DissolutionRoundReport;
export { describeDissolutionRound };
