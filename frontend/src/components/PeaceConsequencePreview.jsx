import { formatTerritory } from '../utils/simulationWarsUi';

const principleLabels = {
  exchange: 'razgranicenje razmenom',
  uti_possidetis: 'zadrzavanje osvojenog (uti possidetis)',
  status_quo_ante: 'povratak okupiranog (status quo ante)'
};

function formatSigned(value) {
  if (!value) return '0 km2';
  return `${value > 0 ? '+' : '-'}${formatTerritory(Math.abs(value))}`;
}

function TerritoryBalanceTable({ balance, nameOf }) {
  if (balance.length === 0) return <p className="muted-text">Sporazum ne menja teritoriju na mapi.</p>;
  return (
    <table className="peace-balance-table">
      <thead>
        <tr><th>Drzava</th><th>Bitke</th><th>Saveznicima</th><th>Zone</th><th>Odredbe</th><th>Neto km2</th><th>Priznato</th></tr>
      </thead>
      <tbody>
        {balance.map((entry) => (
          <tr key={entry.stateId}>
            <td>{nameOf(entry.stateId)}</td>
            <td>{formatSigned(entry.battles)}</td>
            <td>{formatSigned(entry.allies)}</td>
            <td>{formatSigned(entry.zones)}</td>
            <td>{formatSigned(entry.transfers)}</td>
            <td><strong>{formatSigned(entry.net)}</strong></td>
            <td>{entry.recognized ? formatTerritory(entry.recognized) : '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PeaceConsequencePreview({
  war,
  exitingCount,
  remainingBySide,
  affectedBattles,
  willEndWar,
  scope,
  ceasefireDurationMonths,
  clauseCount,
  restoresTerritory,
  principle = null,
  zoneCount = 0,
  territoryBalance = [],
  nameOf = (stateId) => `#${stateId}`
}) {
  const isCeasefire = scope === 'ceasefire';

  return (
    <section className="peace-preview">
      <h4>Posledice sporazuma</h4>
      <ul>
        <li>{isCeasefire ? 'Nijedan ucesnik ne izlazi iz rata.' : <>Iz rata izlazi <strong>{exitingCount}</strong> ucesnika.</>}</li>
        <li>
          Preostaje aktivnih: {war.sideAName} <strong>{remainingBySide.A}</strong>, {war.sideBName}{' '}
          <strong>{remainingBySide.B}</strong>.
        </li>
        <li className={willEndWar ? 'peace-preview-critical' : ''}>
          {willEndWar ? 'Rat ce biti zavrsen mirom.' : 'Rat ostaje aktivan.'}
        </li>
        <li>
          {isCeasefire ? 'Bitaka koje se zamrzavaju' : 'Bitaka koje se zavrsavaju na trenutnoj liniji fronta'}:{' '}
          <strong>{affectedBattles.length}</strong>
        </li>
        {isCeasefire ? <li>Prekid traje <strong>{ceasefireDurationMonths} meseci</strong>; nove bitke nisu dozvoljene, okupirane zone ostaju.</li> : null}
        {principle ? (
          <li>Teritorijalni princip: <strong>{principleLabels[principle]}</strong>; okupacionih zona koje se poravnavaju: <strong>{zoneCount}</strong>.</li>
        ) : null}
        <li>Dodatnih odredbi koje se izvrsavaju: <strong>{clauseCount}</strong></li>
        {restoresTerritory ? (
          <li className="peace-preview-critical">
            Neto teritorijalne promene iz ovog rata do potpisivanja bice ponistene.
          </li>
        ) : null}
      </ul>

      {affectedBattles.length > 0 ? (
        <ul className="peace-preview-battles">
          {affectedBattles.map((battle) => (
            <li key={battle.id}>
              {battle.name}: front {formatTerritory(battle.frontPosition)} se {isCeasefire ? 'zamrzava' : 'trajno poravnava'}
            </li>
          ))}
        </ul>
      ) : null}

      <h5 className="peace-step-subtitle">Teritorijalni bilans po drzavama</h5>
      <TerritoryBalanceTable balance={territoryBalance} nameOf={nameOf} />
      <p className="muted-text">
        Redosled je isti kao na serveru: bitke se zatvaraju na liniji fronta, teritorija se vraca saveznicima, zone se
        razgranicavaju, pa se izvrsavaju odredbe. Priznato je okupirana zemlja koja postaje zvanicna bez promene km2.
        Odredba o ponistavanju svih promena rata nije ukljucena u procenu.
      </p>
    </section>
  );
}

export default PeaceConsequencePreview;
