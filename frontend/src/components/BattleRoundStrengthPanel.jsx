import { buildStrengthMetricRows, formatShareRatio, resolveAirVerdict, resolveDomainVerdict } from '../utils/battleStrengthUi';
import { formatPoints } from '../utils/simulationWarsUi';
import { DataTable } from './ui';

function ShareBar({ shares }) {
  if (!shares) {
    return <div className="round-strength-bar empty" aria-hidden="true" />;
  }

  return (
    <svg className="round-strength-bar" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label={`Napad ${shares.attacker}%, odbrana ${shares.defender}%`}>
      <rect className="attacker" x="0" y="0" width={shares.attacker} height="10" />
      <rect className="defender" x={shares.attacker} y="0" width={shares.defender} height="10" />
    </svg>
  );
}

// Ravan spisak: red domena (naslov + presuda) pa redovi pokazatelja tog domena.
function buildDomainRows(id, title, domainLabel, comparison, verdict = null) {
  return [
    {
      id: `${id}-domain`,
      isDomain: true,
      title,
      leader: comparison.leader,
      verdict: verdict ?? resolveDomainVerdict(comparison.attacker.fund, comparison.defender.fund, comparison.leader, domainLabel)
    },
    ...buildStrengthMetricRows(comparison).map((row) => ({ ...row, id: `${id}-${row.key}` }))
  ];
}

function buildColumns(attackerName, defenderName) {
  return [
    { key: 'metric', label: 'Domen', rowHeader: true, render: (row) => (row.isDomain ? row.title : row.label) },
    {
      key: 'attacker',
      label: `Napad - ${attackerName}`,
      className: 'attacker',
      colSpan: (row) => (row.isDomain ? 3 : 1),
      cellClassName: (row) => (row.isDomain ? `round-strength-verdict leader-${row.leader}` : 'value'),
      render: (row) => (row.isDomain ? row.verdict : formatPoints(row.attacker))
    },
    {
      key: 'ratio',
      label: 'Odnos napad : odbrana',
      cellClassName: () => 'ratio',
      render: (row) => (
        <div className="ratio-inner">
          <ShareBar shares={row.shares} />
          <span>{formatShareRatio(row.shares)}</span>
        </div>
      )
    },
    { key: 'defender', label: `Odbrana - ${defenderName}`, className: 'defender', cellClassName: () => 'value defender', render: (row) => formatPoints(row.defender) }
  ];
}

// Snaga obe strane pred ovaj krug po domenu borbe, sa odnosom u procentima (napad : odbrana).
function BattleRoundStrengthPanel({ comparison, attackerName, defenderName }) {
  if (!comparison) {
    return null;
  }

  const rows = [
    ...buildDomainRows('ground', 'Kopno', 'na kopnu', comparison.ground),
    ...buildDomainRows('air', 'Vazduh', 'u vazduhu', comparison.air, resolveAirVerdict(comparison.air))
  ];

  return (
    <section className="round-strength-panel">
      <h4>Snaga pred krug</h4>
      <DataTable
        className="round-strength-table"
        wrapClassName="round-strength-table-wrap"
        label="Snaga pred krug"
        columns={buildColumns(attackerName, defenderName)}
        rows={rows}
        rowClassName={(row) => (row.isDomain ? 'round-strength-domain' : row.key === 'fund' ? 'fund' : undefined)}
        emptyTitle="Nema podataka o snazi"
      />
      <p className="round-strength-note">
        Avioni dijele napad između vazdušnih i kopnenih ciljeva srazmjerno HELTH-u protivničkih aviona i helikoptera
        u odnosu na sve njegove ciljeve.
        PVO napada samo avione i helikoptere. Odbrana postepeno ublažava štetu;
        kopneno utvrđenje važi za stranu na sopstvenoj teritoriji.

      </p>
    </section>
  );
}

export default BattleRoundStrengthPanel;
