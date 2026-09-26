import { formatPoints, formatTerritory, formatWarDate } from '../utils/simulationWarsUi';
import { formatFortuneFactor, resolveRulesetLabel } from '../utils/battleStrengthUi';

function RoundPointsColumn({ label, tone, points, carriedIn, fortune }) {
  return (
    <div className={`round-points-column ${tone}`}>
      <span className="round-points-label">{label}</span>
      <dl>
        <div>
          <dt>AIR fond</dt>
          <dd>{formatPoints(points.airPoints)}</dd>
        </div>
        <div>
          <dt>AIR potroseno</dt>
          <dd>{formatPoints(points.airPointsSpent)}</dd>
        </div>
        <div>
          <dt>GROUND fond</dt>
          <dd>{formatPoints(points.groundPoints)}</dd>
        </div>
        <div>
          <dt>GROUND potroseno</dt>
          <dd>{formatPoints(points.groundPointsSpent)}</dd>
        </div>
        {carriedIn > 0 ? (
          <div>
            <dt>Preneto iz proslog kruga</dt>
            <dd>{formatPoints(carriedIn)}</dd>
          </div>
        ) : null}
        {fortune ? (
          <div>
            <dt>Sreca AIR / GROUND</dt>
            <dd>{formatFortuneFactor(fortune.air)} / {formatFortuneFactor(fortune.ground)}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function resolveCarriedIn(round, role) {
  const carry = round.balance?.carryIn?.[role];
  return carry ? Number(carry.air ?? 0) + Number(carry.ground ?? 0) : 0;
}

function BattleRoundsTab({ rounds }) {
  if (rounds.length === 0) {
    return (
      <div className="wars-empty-state">
        <strong>Nijedan borbeni krug jos nije odigran.</strong>
        <span>Prvi krug se izvrsava pri sledecoj tromesecnoj obradi simulacije.</span>
      </div>
    );
  }

  return (
    <div className="battle-rounds-list">
      {[...rounds].reverse().map((round) => (
        <article key={round.id} className="battle-round-card">
          <header>
            <div>
              <h4>Krug {round.roundNumber}</h4>
              <span className="battle-round-rules">{resolveRulesetLabel(round.balance?.rulesetVersion)}</span>
              {round.balance?.attackerCapException || round.balance?.defenderCapException
                ? <p className="muted-text">Primijenjen izuzetak jednog sredstva da limit ne blokira gubitke.</p> : null}
              <span className="battle-round-date">{formatWarDate(round.resolvedYear, round.resolvedMonth)}</span>
              {round.balance?.manuallyAdjusted ? <span className="battle-round-adjusted">Rucno korigovan obracun</span> : null}
            </div>
            <div className="battle-round-front">
              <span>
                Front: {formatTerritory(round.frontPositionBefore)} &rarr; {formatTerritory(round.frontPositionAfter)}
              </span>
              <span className={`battle-round-shift ${round.frontShift >= 0 ? 'attacker' : 'defender'}`}>
                pomeraj {formatTerritory(round.frontShift)} (R = {round.relativeAdvantage.toFixed(3)})
              </span>
            </div>
          </header>

          <div className="battle-round-points">
            <RoundPointsColumn
              label="Napad"
              tone="attacker"
              points={round.attacker}
              carriedIn={resolveCarriedIn(round, 'attacker')}
              fortune={round.balance?.fortune?.attacker}
            />
            <RoundPointsColumn
              label="Odbrana"
              tone="defender"
              points={round.defender}
              carriedIn={resolveCarriedIn(round, 'defender')}
              fortune={round.balance?.fortune?.defender}
            />
          </div>
        </article>
      ))}
    </div>
  );
}

export default BattleRoundsTab;
