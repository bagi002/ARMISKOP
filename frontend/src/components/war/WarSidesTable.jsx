import { WAR_SIDE_ROLES, formatPoints } from '../../utils/simulationWarsUi';
import { buildLossRows, describeParticipant } from '../../utils/warDossierUi';
import BattleSideSwatch from '../battle/BattleSideSwatch';

function SideHead({ side, sideKey, isLeading, color }) {
  const un = side.unContingentLosses;
  return (
    <section className="ks-war-side-head" aria-label={`Učesnici: ${side.name}`} style={{ '--war-side-color': color }}>
      <header>
        <small>{WAR_SIDE_ROLES[sideKey]}</small>
        <h3>{side.name}</h3>
        {isLeading ? <b>Vodi</b> : null}
      </header>
      <ul>
        {side.participants.map((participant) => {
          const { type, armies, dates, status, losses } = describeParticipant(participant);
          return (
            <li key={participant.id} className={participant.status === 'exited' ? 'is-exited' : undefined}>
              <strong>{participant.stateName}</strong>
              <span>{[type, armies].filter(Boolean).join(' · ')}</span>
              <span>{status} · {dates}</span>
              <b>{losses}</b>
            </li>
          );
        })}
      </ul>
      {side.unMandate ? <p>UN mandat: rezolucija #{side.unMandate.resolutionNumber} · {side.unMandate.title}. UN vojske smiju da podržavaju ovu stranu.</p> : null}
      {un?.quantity > 0 ? <p>UN kontingent uz ovu stranu izgubio je {un.quantity} kom. / {formatPoints(un.points)} poena, uključeno u gubitke strane.</p> : null}
    </section>
  );
}

function LossCells({ row, side, reversed }) {
  const isBetter = row.better === side;
  const cells = [
    <td key="quantity">{row[side].quantity.toLocaleString('sr-RS')}</td>,
    <td key="points" className={isBetter ? 'is-better' : undefined}>{formatPoints(row[side].points)}{isBetter ? <span className="visually-hidden"> (manji gubitak)</span> : null}</td>
  ];
  return reversed ? cells.reverse() : cells;
}

// Jedna tabela gubitaka (REQ-SW-1451): strana A lijevo, kategorija u sredini, strana B desno, uz traku odnosa poena.
function WarSidesTable({ sides, leadingSide, colors }) {
  const rows = buildLossRows(sides);
  return (
    <section className="ks-plate ks-war-compare" aria-label="Strane i gubici">
      <div className="ks-war-side-heads">
        {['A', 'B'].map((key) => <SideHead key={key} side={sides[key]} sideKey={key} isLeading={leadingSide === key} color={colors[key]} />)}
      </div>
      <table className="ui-table">
        <caption>Gubici obje strane. Traka poredi poene, a podebljan broj je manji gubitak.</caption>
        <thead>
          <tr>
            <th scope="colgroup" colSpan="2"><BattleSideSwatch color={colors.A} /> {sides.A.name}</th>
            <th scope="col" rowSpan="2">Kategorija</th>
            <th scope="colgroup" colSpan="2"><BattleSideSwatch color={colors.B} /> {sides.B.name}</th>
          </tr>
          <tr><th scope="col">Komada</th><th scope="col">Poena</th><th scope="col">Poena</th><th scope="col">Komada</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={row.key === 'total' ? 'is-total' : undefined}>
              <LossCells row={row} side="A" />
              <th scope="row">
                {row.label}
                {row.shareA === null ? null : (
                  <span className="ks-war-ratio" aria-hidden="true">
                    <i style={{ width: `${row.shareA}%`, '--war-side-color': colors.A }} />
                    <i style={{ width: `${100 - row.shareA}%`, '--war-side-color': colors.B }} />
                  </span>
                )}
              </th>
              <LossCells row={row} side="B" reversed />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default WarSidesTable;
