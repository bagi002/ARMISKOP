import { formatPoints } from '../utils/simulationWarsUi';
import { formatShare, isRebalancedRuleset, resolveAirVerdict, resolveDomainVerdict, resolveFrontEstimate } from '../utils/battleStrengthUi';

function StrengthBar({ attackerShare, leader }) {
  const attackerPercent = Math.round(attackerShare * 1000) / 10;

  return (
    <div className={`strength-bar leader-${leader}`} role="img" aria-label={`Udeo napada ${formatShare(attackerShare)}`}>
      <span className="strength-bar-attacker" style={{ width: `${attackerPercent}%` }} />
      <span className="strength-bar-defender" style={{ width: `${100 - attackerPercent}%` }} />
    </div>
  );
}

function SideValues({ tone, values }) {
  return (
    <div className={`strength-side ${tone}`}>
      <strong>{formatPoints(values.fund)}</strong>
      <span>
        ATK {formatPoints(values.attack)} / DEF {formatPoints(values.defense)} / HELTH {formatPoints(values.health)}
      </span>
      {values.aircraftGroundAttack > 0 ? <span>avioni na kopno: ATK {formatPoints(values.aircraftGroundAttack)}</span> : null}
      {values.carried > 0 ? <span>+ preneto {formatPoints(values.carried)}</span> : null}
    </div>
  );
}

function DomainRow({ title, domainLabel, comparison, verdict = null }) {
  return (
    <article className="strength-row">
      <header>
        <h4>{title}</h4>
        <span className={`strength-verdict leader-${comparison.leader}`}>
          {verdict ?? resolveDomainVerdict(comparison.attacker.fund, comparison.defender.fund, comparison.leader, domainLabel)}
        </span>
      </header>
      <div className="strength-row-body">
        <SideValues tone="attacker" values={comparison.attacker} />
        <StrengthBar attackerShare={comparison.attackerShare} leader={comparison.leader} />
        <SideValues tone="defender" values={comparison.defender} />
      </div>
    </article>
  );
}

function BattleStrengthComparison({ comparison, attackerName, defenderName }) {
  if (!comparison) {
    return null;
  }

  const frontEstimate = resolveFrontEstimate(comparison.push.estimatedFrontShift);
  const rebalanced = isRebalancedRuleset(comparison.rulesetVersion);

  return (
    <section className="panel-card battle-strength-comparison">
      <header className="strength-header">
        <div>
          <h3>Odnos snaga</h3>
          <p className="muted-text">
            {comparison.source === 'live'
              ? 'Predlog iz trenutnog sastava. Odbrana ublažava napad, a preživjele manevarske snage ograničavaju prodor.'
              : 'Odnos snaga iz poslednjeg odigranog kruga.'}
          </p>
        </div>
        <div className="strength-legend">
          <span className="attacker">Napad: {attackerName}</span>
          <span className="defender">Odbrana: {defenderName}</span>
        </div>
      </header>

      <DomainRow title={rebalanced ? "Napad na kopnene ciljeve" : "Kopno"} domainLabel="na kopnu" comparison={comparison.ground} />
      <DomainRow title={rebalanced ? "Protivvazdušna borba" : "Vazduh"} domainLabel="u vazduhu" comparison={comparison.air}
        verdict={resolveAirVerdict(comparison.air)} />

      <article className="strength-row push">
        <header>
          <h4>{rebalanced ? 'Prodor manevarskih snaga' : 'Istorijski prodor (kopno + 25% vazduha)'}</h4>
          <span className={`strength-verdict leader-${comparison.push.leader}`}>
            {resolveDomainVerdict(comparison.push.attacker, comparison.push.defender, comparison.push.leader, 'u prodoru')}
          </span>
        </header>
        <div className="strength-row-body">
          <div className="strength-side attacker">
            <strong>{formatPoints(comparison.push.attacker)}</strong>
          </div>
          <StrengthBar attackerShare={comparison.push.attackerShare} leader={comparison.push.leader} />
          <div className="strength-side defender">
            <strong>{formatPoints(comparison.push.defender)}</strong>
          </div>
        </div>
        {frontEstimate ? <p className="strength-front-estimate">{frontEstimate}</p> : null}
      </article>
    </section>
  );
}

export default BattleStrengthComparison;
