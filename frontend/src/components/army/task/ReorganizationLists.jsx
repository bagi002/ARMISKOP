import { formatKm } from '../../../utils/armyFormationPositionsUi';

const change = (from, to) => (from === to ? from : `${from} → ${to}`);
const changeKm = (from, to) => (formatKm(from) === formatKm(to) ? formatKm(to) : `${formatKm(from).replace(' km', '')} → ${formatKm(to)}`);

// Stavke prijedloga (REQ-SW-1376): kvačica prihvata, a naziv bira jedinicu na karti.
function ReorganizationMoves({ moves, mode, acceptedIds, onToggle, onChoose }) {
  return (
    <ul className="ks-army-map-moves" aria-label="Predložene izmjene">
      {moves.map((move) => (
        <li key={move.memberId}>
          <input type="checkbox" checked={acceptedIds.has(move.memberId)} aria-label={`Prihvati: ${move.name}`} onChange={() => onToggle(move.memberId)} />
          <button type="button" className="ks-formation-pick" title="Izaberi jedinicu na karti" onClick={() => onChoose(move.memberId)}>{move.name}</button>
          <span>{changeKm(move.kmBefore, move.kmAfter)}</span>
          <small>{mode.key === 'relocate' ? `${move.fromCity} → ${move.cityName} · put ${formatKm(move.travelKm)}` : `${move.fromName} → ${move.toName}`}</small>
        </li>
      ))}
    </ul>
  );
}

// Ishod po formacijama (REQ-SW-1376): broj podređenih, raspon i koliko ih je daleko, sada i poslije prihvaćenih izmjena.
function ReorganizationFormations({ before, after, isUnits }) {
  const next = new Map(after.map((entry) => [entry.id, entry]));
  return (
    <table className="ks-task-outcome">
      <thead><tr><th scope="col">Formacija</th><th scope="col">{isUnits ? 'Jed.' : 'Form.'}</th><th scope="col">Raspon</th><th scope="col">Daleko</th></tr></thead>
      <tbody>
        {before.map((entry) => {
          const future = next.get(entry.id) ?? entry;
          return (
            <tr key={entry.id}>
              <th scope="row"><span className="ks-army-map-color" style={{ background: entry.color }} aria-hidden="true" />{entry.name}</th>
              <td>{change(entry.members.length, future.members.length)}</td>
              <td>{changeKm(entry.range, future.range)}</td>
              <td className={future.far ? 'is-far' : undefined}>{change(entry.far, future.far)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export { ReorganizationFormations, ReorganizationMoves };
