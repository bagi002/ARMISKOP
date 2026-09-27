import { formatPoints, formatWarDate } from '../utils/simulationWarsUi';

function ParticipantRow({ participant }) {
  return (
    <li className={`war-side-participant ${participant.status === 'exited' ? 'exited' : ''}`}>
      <div className="war-side-participant-identity">
        <strong>{participant.stateName}</strong>
        <span className="war-side-participant-type">
          {participant.participantType === 'confederation' ? 'Konfederacija' : 'Drzava'}
          {participant.armyCount ? ` - ${participant.armyCount} vojski` : ''}
        </span>
      </div>
      <div className="war-side-participant-dates">
        <span>Ulazak: {formatWarDate(participant.joinedYear, participant.joinedMonth)}</span>
        {participant.status === 'exited' ? (
          <span>
            Izlazak: {formatWarDate(participant.exitedYear, participant.exitedMonth)}
            {participant.exitReasonLabel ? ` (${participant.exitReasonLabel})` : ''}
          </span>
        ) : (
          <span className="war-side-participant-active">Aktivan ucesnik</span>
        )}
      </div>
      <div className="war-side-participant-losses">
        <span>{participant.losses.quantity} kom.</span>
        <span>{formatPoints(participant.losses.points)} poena</span>
      </div>
    </li>
  );
}

function CategoryLossRow({ entry }) {
  return (
    <tr>
      <th scope="row">{entry.label}</th>
      <td>{entry.quantity}</td>
      <td>{formatPoints(entry.points)}</td>
    </tr>
  );
}

function WarSideColumn({ side, sideKey, isLeading }) {
  return (
    <section className={`war-detail-side side-${sideKey.toLowerCase()} ${isLeading ? 'leading' : ''}`}>
      <header className="war-detail-side-header">
        <div>
          <span className="war-side-tag">Strana {sideKey}</span>
          <h3>{side.name}</h3>
        </div>
        {isLeading ? <span className="war-leading-flag">Vodi</span> : null}
      </header>

      <ul className="war-side-participant-list">
        {side.participants.map((participant) => (
          <ParticipantRow key={participant.id} participant={participant} />
        ))}
      </ul>

      {side.unMandate ? (
        <p className="war-side-un-mandate">
          UN mandat: rezolucija #{side.unMandate.resolutionNumber} · {side.unMandate.title} dozvoljava UN vojskama da
          podrzavaju ovu stranu.
        </p>
      ) : null}

      {side.unContingentLosses?.quantity > 0 ? (
        <p className="war-side-un-losses">
          UN kontingent u podrsci ove strane izgubio je {side.unContingentLosses.quantity} kom. /{' '}
          {formatPoints(side.unContingentLosses.points)} poena (ukljuceno u gubitke strane).
        </p>
      ) : null}

      <table className="war-losses-table">
        <caption>
          Gubici strane: {side.losses.quantity} kom. / {formatPoints(side.losses.points)} poena
        </caption>
        <thead>
          <tr>
            <th scope="col">Kategorija</th>
            <th scope="col">Komada</th>
            <th scope="col">Poena</th>
          </tr>
        </thead>
        <tbody>
          {Object.values(side.losses.byCategory).map((entry) => (
            <CategoryLossRow key={entry.category} entry={entry} />
          ))}
        </tbody>
      </table>
    </section>
  );
}

function WarSidesPanel({ sides, leadingSide }) {
  return (
    <div className="war-detail-sides-grid">
      <WarSideColumn side={sides.A} sideKey="A" isLeading={leadingSide === 'A'} />
      <WarSideColumn side={sides.B} sideKey="B" isLeading={leadingSide === 'B'} />
    </div>
  );
}

export default WarSidesPanel;
