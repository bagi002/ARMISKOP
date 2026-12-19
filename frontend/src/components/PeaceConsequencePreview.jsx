import { formatTerritory } from '../utils/simulationWarsUi';
import { DataTable } from './ui';

const principleLabels = {
  exchange: 'razgraničenje razmjenom',
  uti_possidetis: 'zadržavanje osvojenog (uti possidetis)',
  status_quo_ante: 'povratak okupiranog (status quo ante)'
};

function formatSigned(value) {
  if (!value) return '0 km2';
  return `${value > 0 ? '+' : '-'}${formatTerritory(Math.abs(value))}`;
}

function buildBalanceColumns(nameOf) {
  return [
    { key: 'stateId', label: 'Država', render: (entry) => nameOf(entry.stateId) },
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
      label="Teritorijalni bilans po državama"
      columns={buildBalanceColumns(nameOf)}
      rows={balance}
      rowKey="stateId"
      emptyTitle="Bez teritorijalnih promjena"
      emptyMessage="Sporazum ne mijenja teritoriju na mapi."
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
      <h4>Posljedice sporazuma</h4>
      <ul>
        <li>{isCeasefire ? 'Nijedan učesnik ne izlazi iz rata.' : <>Iz rata izlazi <strong>{exitingCount}</strong> učesnika.</>}</li>
        <li>
          Preostaje aktivnih: {war.sideAName} <strong>{remainingBySide.A}</strong>, {war.sideBName}{' '}
          <strong>{remainingBySide.B}</strong>.
        </li>
        <li className={willEndWar ? 'peace-preview-critical' : ''}>
          {willEndWar ? 'Rat će biti završen mirom.' : 'Rat ostaje aktivan.'}
        </li>
        <li>
          {isCeasefire ? 'Bitaka koje se zamrzavaju' : 'Bitaka koje se završavaju na trenutnoj liniji fronta'}:{' '}
          <strong>{affectedBattles.length}</strong>
        </li>
        {isCeasefire ? <li>Prekid traje <strong>{ceasefireDurationMonths} mjeseci</strong>; nove bitke nisu dozvoljene, okupirane zone ostaju.</li> : null}
        {principle ? (
          <li>Teritorijalni princip: <strong>{principleLabels[principle]}</strong>; okupacionih zona koje se poravnavaju: <strong>{zoneCount}</strong>.</li>
        ) : null}
        <li>Dodatnih odredbi koje se izvršavaju: <strong>{clauseCount}</strong></li>
        {restoresTerritory ? (
          <li className="peace-preview-critical">
            Neto teritorijalne promjene iz ovog rata do potpisivanja biće poništene.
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

      <h5 className="peace-step-subtitle">Teritorijalni bilans po državama</h5>
      <TerritoryBalanceTable balance={territoryBalance} nameOf={nameOf} />
      <p className="ui-muted">
        Redoslijed je isti kao na serveru: bitke se zatvaraju na liniji fronta, teritorija se vraća saveznicima, zone se
        razgraničavaju, pa se izvršavaju odredbe. Priznato je okupirana zemlja koja postaje zvanična bez promjene km2.
        Odredba o poništavanju svih promjena rata nije uključena u procjenu.
      </p>
    </section>
  );
}

export default PeaceConsequencePreview;
