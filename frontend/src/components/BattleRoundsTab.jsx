import { formatPoints, formatTerritory, formatWarDate } from '../utils/simulationWarsUi';

function RoundPointsColumn({ label, tone, points }) {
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
      </dl>
    </div>
  );
}

function BattleRoundsTab({ rounds }) {
  if (rounds.length === 0) {
    return (
      <div className="wars-empty-state">
        <strong>Nijedan borbeni krug jos nije odigran.</strong>
        <span>Prvi krug se izvrsava pri sledecem potezu simulacije.</span>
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
              <span className="battle-round-date">
                {formatWarDate(round.resolvedYear, round.resolvedMonth)} - potez {round.resolvedTurnNumber}
              </span>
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
            <RoundPointsColumn label="Napad" tone="attacker" points={round.attacker} />
            <RoundPointsColumn label="Odbrana" tone="defender" points={round.defender} />
          </div>
        </article>
      ))}
    </div>
  );
}

export default BattleRoundsTab;
