import { formatTerritory } from '../utils/simulationWarsUi';
import { DataTable } from './ui';

const principleLabels = {
  exchange: 'razgranicenje razmenom',
  uti_possidetis: 'zadrzavanje osvojenog (uti possidetis)',
  status_quo_ante: 'povratak okupiranog (status quo ante)'
};

function formatSigned(value) {
  if (!value) return '0 km2';
  return `${value > 0 ? '+' : '-'}${formatTerritory(Math.abs(value))}`;
}

function buildBalanceColumns(nameOf) {
  return [
    { key: 'stateId', label: 'Drzava', render: (entry) => nameOf(entry.stateId) },
    { key: 'battles', label: 'Bitke', render: (entry) => formatSigned(entry.battles) },
    { key: 'allies', label: 'Saveznicima', render: (entry) => formatSigned(entry.allies) },
    { key: 'zones', label: 'Zone', render: (entry) => formatSigned(entry.zones) },
    { key: 'transfers', label: 'Odredbe', render: (entry) => formatSigned(entry.transfers) },
    { key: 'net', label: 'Neto km2', render: (entry) => <strong>{formatSigned(entry.net)}</strong> },
    { key: 'recognized', label: 'Priznato', render: (entry) => (entry.recognized ? formatTerritory(entry.recognized) : '-') }
  ];
}

function TerritoryBalanceTable({ balance, nameOf }) {
  return (
    <DataTable
      className="peace-balance-table"
      label="Teritorijalni bilans po drzavama"
      columns={buildBalanceColumns(nameOf)}
      rows={balance}
      rowKey="stateId"
      emptyTitle="Bez teritorijalnih promena"
      emptyMessage="Sporazum ne menja teritoriju na mapi."
    />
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
      <p className="ui-muted">
        Redosled je isti kao na serveru: bitke se zatvaraju na liniji fronta, teritorija se vraca saveznicima, zone se
        razgranicavaju, pa se izvrsavaju odredbe. Priznato je okupirana zemlja koja postaje zvanicna bez promene km2.
        Odredba o ponistavanju svih promena rata nije ukljucena u procenu.
      </p>
    </section>
  );
}

export default PeaceConsequencePreview;
