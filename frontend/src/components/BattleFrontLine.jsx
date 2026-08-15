import { buildFrontMarkers, resolveFrontNarrative, resolveFrontScalePercent } from '../utils/simulationBattleUi';

function BattleFrontLine({ battle }) {
  const markers = buildFrontMarkers(battle);
  const originPercent = resolveFrontScalePercent(0, battle.targetTerritory, battle.backlineTerritory);
  const currentPercent = resolveFrontScalePercent(
    battle.frontPosition,
    battle.targetTerritory,
    battle.backlineTerritory
  );
  const narrative = resolveFrontNarrative(battle);
  const isAttackerAhead = battle.frontPosition > 0;

  return (
    <section className="panel-card battle-front-line">
      <header className="battle-front-line-header">
        <div>
          <h3>Linija fronta</h3>
          <p className={`battle-front-narrative tone-${narrative.tone}`}>
            <strong>{narrative.title}</strong>
            <span>{narrative.detail}</span>
          </p>
        </div>
        <div className="battle-front-endpoints">
          <span className="battle-front-endpoint defender">
            Odbrana: <strong>{battle.defenderStateName}</strong>
            {battle.defenderIsDelegated ? ` (${battle.defenderTerritorialStateName})` : ''}
          </span>
          <span className="battle-front-endpoint attacker">
            Napad: <strong>{battle.attackerStateName}</strong>
            {battle.attackerIsDelegated ? ` (${battle.attackerTerritorialStateName})` : ''}
          </span>
        </div>
      </header>

      <div className="battle-front-scale">
        <div className="battle-front-track">
          <span
            className={`battle-front-progress ${isAttackerAhead ? 'attacker' : 'defender'}`}
            style={{
              left: `${Math.min(originPercent, currentPercent)}%`,
              width: `${Math.abs(currentPercent - originPercent)}%`
            }}
          />

          {markers.map((marker) => (
            <span key={marker.key} className={`battle-front-marker tone-${marker.tone}`} style={{ left: `${marker.percent}%` }}>
              <span className="battle-front-marker-line" aria-hidden="true" />
              <span className="battle-front-marker-label">
                <strong>{marker.label}</strong>
                <span>{marker.caption}</span>
              </span>
            </span>
          ))}

          <span
            className={`battle-front-current ${isAttackerAhead ? 'attacker' : 'defender'}`}
            style={{ left: `${currentPercent}%` }}
          >
            <span className="battle-front-current-value">{battle.frontPosition} km2</span>
          </span>
        </div>
      </div>

      <p className="battle-front-footnote">
        {battle.status === 'completed'
          ? `Konacno poravnanje: ${battle.territoryTransfer} km2 je trajno preneto (${battle.outcomeLabel}).`
          : 'Prikazana kontrola je privremena i prenosi se na drzave tek kada se bitka zavrsi.'}
      </p>
    </section>
  );
}

export default BattleFrontLine;
