import { Link } from 'react-router-dom';
import WarStatusBadge from './WarStatusBadge';
import { formatPoints, formatTerritory, formatWarDate } from '../utils/simulationWarsUi';
import { resolveFrontScalePercent } from '../utils/simulationBattleUi';
import { describeLastRound } from '../utils/warHubUi';
import { Chip, GameButton } from './ui';

function BattleFrontPreview({ battle }) {
  const originPercent = resolveFrontScalePercent(0, battle.targetTerritory, battle.backlineTerritory);
  const currentPercent = resolveFrontScalePercent(battle.frontPosition, battle.targetTerritory, battle.backlineTerritory);
  const isAttackerAhead = battle.frontPosition > 0;
  const left = Math.min(originPercent, currentPercent);
  const width = Math.abs(currentPercent - originPercent);

  return (
    <svg className="battle-front-preview" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <rect className="battle-front-preview-track" x="0" y="2" width="100" height="6" />
      <rect className={`battle-front-preview-fill ${isAttackerAhead ? 'attacker' : 'defender'}`} x={left} y="2" width={width} height="6" />
      <rect className="battle-front-preview-origin" x={Math.max(0, originPercent - 0.3)} y="0" width="0.6" height="10" />
      <rect className={`battle-front-preview-head ${isAttackerAhead ? 'attacker' : 'defender'}`} x={Math.max(0, Math.min(99, currentPercent - 0.6))} y="0" width="1.2" height="10" />
    </svg>
  );
}

function BattleCard({ battle, simulationId, warId }) {
  return (
    <article className={`battle-card status-${battle.status}`}>
      <header className="battle-card-header">
        <div>
          <p className="war-card-kicker">Bitka #{battle.id}</p>
          <h4>
            <Link to={`/simulations/${simulationId}/wars/${warId}/battles/${battle.id}`}>{battle.name}</Link>
          </h4>
        </div>
        {battle.isMine ? <Chip tone="gold">Moja bitka</Chip> : null}
        <WarStatusBadge
          status={battle.status}
          activeLabel="U toku"
          completedLabel="Zavrsena"
          reason={battle.completionReasonLabel}
        />
      </header>

      <p className="battle-card-actors">
        <strong>{battle.attackerStateName}</strong>
        {battle.attackerIsDelegated ? <span className="battle-territorial-note"> (teritorija: {battle.attackerTerritorialStateName})</span> : null}{' '}
        napada <strong>{battle.defenderStateName}</strong>
        {battle.defenderIsDelegated ? <span className="battle-territorial-note"> (teritorija: {battle.defenderTerritorialStateName})</span> : null}
        {battle.isContact ? ' - bitka susreta na mapi' : ` na ${battle.targetTerritory} km2 uz zaledje od ${battle.backlineTerritory} km2`}
      </p>

      {battle.isContact ? null : <BattleFrontPreview battle={battle} />}
      {/* Status posljednje runde (REQ-SW-610). */}
      {describeLastRound(battle, formatTerritory) ? <p className="battle-card-round">{describeLastRound(battle, formatTerritory)}</p> : null}

      <dl className="battle-card-meta">
        {battle.isContact ? null : (
          <div>
            <dt>Front</dt>
            <dd className={battle.frontPosition >= 0 ? 'positive' : 'negative'}>{formatTerritory(battle.frontPosition)}</dd>
          </div>
        )}
        <div>
          <dt>Krugova</dt>
          <dd>{battle.roundsPlayed}</dd>
        </div>
        <div>
          <dt>Pocetak</dt>
          <dd>{formatWarDate(battle.createdYear, battle.createdMonth)}</dd>
        </div>
        <div>
          <dt>Gubici napada</dt>
          <dd>
            {battle.attackerLostQuantity} kom. / {formatPoints(battle.attackerLostPoints)} p.
          </dd>
        </div>
        <div>
          <dt>Gubici odbrane</dt>
          <dd>
            {battle.defenderLostQuantity} kom. / {formatPoints(battle.defenderLostPoints)} p.
          </dd>
        </div>
        {battle.status === 'completed' ? (
          <div>
            <dt>Ishod</dt>
            <dd>
              {battle.outcomeLabel}{battle.isContact ? '' : ` (${formatTerritory(battle.territoryTransfer)})`}
            </dd>
          </div>
        ) : null}
        {battle.status !== 'completed' && !battle.isContact ? (
          <div>
            <dt>Prag napadaca</dt>
            <dd>{battle.attackerThreshold} km2</dd>
          </div>
        ) : null}
      </dl>

      <footer className="battle-card-footer">
        <GameButton size="small" to={`/simulations/${simulationId}/wars/${warId}/battles/${battle.id}`}>
          Otvori bitku
        </GameButton>
        {battle.status === 'completed' && battle.completionReasonLabel ? (
          <span className="battle-card-reason">{battle.completionReasonLabel}</span>
        ) : null}
      </footer>
    </article>
  );
}

export default BattleCard;
