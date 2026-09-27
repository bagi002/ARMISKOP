import { buildStrengthMetricRows, formatShareRatio, resolveAirVerdict, resolveDomainVerdict } from '../utils/battleStrengthUi';
import { formatPoints } from '../utils/simulationWarsUi';

function ShareBar({ shares }) {
  if (!shares) {
    return <div className="round-strength-bar empty" aria-hidden="true" />;
  }

  return (
    <div className="round-strength-bar" role="img" aria-label={`Napad ${shares.attacker}%, odbrana ${shares.defender}%`}>
      <span className="attacker" style={{ width: `${shares.attacker}%` }} />
      <span className="defender" style={{ width: `${shares.defender}%` }} />
    </div>
  );
}

function DomainRows({ title, domainLabel, comparison, verdict = null }) {
  const rows = buildStrengthMetricRows(comparison);

  return (
    <>
      <tr className="round-strength-domain">
        <th scope="rowgroup" colSpan={2}>
          {title}
        </th>
        <td colSpan={3} className={`round-strength-verdict leader-${comparison.leader}`}>
          {verdict ?? resolveDomainVerdict(comparison.attacker.fund, comparison.defender.fund, comparison.leader, domainLabel)}
        </td>
      </tr>
      {rows.map((row) => (
        <tr key={row.key} className={row.key === 'fund' ? 'fund' : ''}>
          <td />
          <th scope="row">{row.label}</th>
          <td className="value attacker">{formatPoints(row.attacker)}</td>
          <td className="ratio">
            <div className="ratio-inner">
              <ShareBar shares={row.shares} />
              <span>{formatShareRatio(row.shares)}</span>
            </div>
          </td>
          <td className="value defender">{formatPoints(row.defender)}</td>
        </tr>
      ))}
    </>
  );
}

// Snaga obe strane pred ovaj krug po domenu borbe, sa odnosom u procentima (napad : odbrana).
function BattleRoundStrengthPanel({ comparison, attackerName, defenderName }) {
  if (!comparison) {
    return null;
  }

  return (
    <section className="round-strength-panel">
      <h4>Snaga pred krug</h4>
      <div className="round-strength-table-wrap">
        <table className="round-strength-table">
          <thead>
            <tr>
              <th scope="col" colSpan={2}>
                Domen
              </th>
              <th scope="col" className="attacker">
                Napad - {attackerName}
              </th>
              <th scope="col">Odnos napad : odbrana</th>
              <th scope="col" className="defender">
                Odbrana - {defenderName}
              </th>
            </tr>
          </thead>
          <tbody>
            <DomainRows title="Kopno" domainLabel="na kopnu" comparison={comparison.ground} />
            <DomainRows title="Vazduh" domainLabel="u vazduhu" comparison={comparison.air} verdict={resolveAirVerdict(comparison.air)} />
          </tbody>
        </table>
      </div>
      <p className="round-strength-note">
        Avioni dijele napad između vazdušnih i kopnenih ciljeva srazmerno HELTH-u protivničkih aviona i helikoptera
        u odnosu na sve njegove ciljeve.
        PVO napada samo avione i helikoptere. Odbrana postepeno ublažava štetu;
        kopneno utvrđenje važi za stranu na sopstvenoj teritoriji.

      </p>
    </section>
  );
}

export default BattleRoundStrengthPanel;
