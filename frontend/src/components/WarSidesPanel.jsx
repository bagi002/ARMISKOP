import { WAR_SIDE_ROLES, formatPoints, formatWarDate } from '../utils/simulationWarsUi';
import { DataTable } from './ui';

function ParticipantRow({ participant }) {
  return (
    <li className={`war-side-participant ${participant.status === 'exited' ? 'exited' : ''}`}>
      <div className="war-side-participant-identity">
        <strong>{participant.stateName}</strong>
        <span className="war-side-participant-type">
          {participant.participantType === 'confederation' ? 'Konfederacija' : 'Država'}
          {participant.armyCount ? ` · vojski: ${participant.armyCount}` : ''}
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
          <span className="war-side-participant-active">Aktivan učesnik</span>
        )}
      </div>
      <div className="war-side-participant-losses">
        <span>{participant.losses.quantity} kom.</span>
        <span>{formatPoints(participant.losses.points)} poena</span>
      </div>
    </li>
  );
}

const lossColumns = [
  { key: 'label', label: 'Kategorija', rowHeader: true },
  { key: 'quantity', label: 'Komada' },
  { key: 'points', label: 'Poena', render: (entry) => formatPoints(entry.points) }
];

function WarSideColumn({ side, sideKey, isLeading }) {
  const color = side.participants[0]?.stateColor;
  return (
    <section className={`war-detail-side side-${sideKey.toLowerCase()} ${isLeading ? 'leading' : ''}`} style={color ? { '--war-side-color': color } : undefined}>
      <header className="war-detail-side-header">
        <div>
          <span className="war-side-tag">{WAR_SIDE_ROLES[sideKey]}</span>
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
          podržavaju ovu stranu.
        </p>
      ) : null}

      {side.unContingentLosses?.quantity > 0 ? (
        <p className="war-side-un-losses">
          UN kontingent u podršci ove strane izgubio je {side.unContingentLosses.quantity} kom. /{' '}
          {formatPoints(side.unContingentLosses.points)} poena (uključeno u gubitke strane).
        </p>
      ) : null}

      <DataTable
        className="war-losses-table"
        caption={`Gubici strane: ${side.losses.quantity} kom. / ${formatPoints(side.losses.points)} poena`}
        columns={lossColumns}
        rows={Object.values(side.losses.byCategory)}
        rowKey="category"
        emptyTitle="Nema gubitaka"
        emptyMessage="Strana još nema evidentiranih gubitaka."
      />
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
