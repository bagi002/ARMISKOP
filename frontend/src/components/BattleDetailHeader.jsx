import { useState } from 'react';
import { Link } from 'react-router-dom';
import WarStatusBadge from './WarStatusBadge';
import { formatTerritory, formatWarDate } from '../utils/simulationWarsUi';
import { resolveConclusionHint } from '../utils/simulationBattleUi';

function ConcludeAction({ battle, role, isBusy, onConclude }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const canConclude = role === 'attacker' ? battle.canAttackerConclude : battle.canDefenderConclude;
  const hint = resolveConclusionHint(battle, role);
  const label = role === 'attacker' ? 'Zavrsi kao napadac' : 'Zavrsi kao odbrana';

  if (!isConfirming) {
    return (
      <button
        type="button"
        className={`button ${role === 'attacker' ? 'primary' : 'secondary'}`}
        onClick={() => setIsConfirming(true)}
        disabled={isBusy || !canConclude}
        title={hint}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="battle-conclude-confirm">
      <span>
        Trajno prenosi {formatTerritory(battle.frontPosition)} i oslobadja sve angazovane jedinice. Nastaviti?
      </span>
      <button
        type="button"
        className="button danger"
        disabled={isBusy}
        onClick={async () => {
          await onConclude(role);
          setIsConfirming(false);
        }}
      >
        Potvrdi zavrsetak
      </button>
      <button type="button" className="button ghost" disabled={isBusy} onClick={() => setIsConfirming(false)}>
        Odustani
      </button>
    </div>
  );
}

function BattleDetailHeader({ simulationId, war, battle, isBusy, onConclude }) {
  const isActive = battle.status === 'active';

  return (
    <section className="panel-card battle-detail-header">
      <div className="war-detail-breadcrumbs">
        <Link to={`/simulations/${simulationId}/wars`}>Ratovi i bitke</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/simulations/${simulationId}/wars/${war.id}`}>{war.name}</Link>
        <span aria-hidden="true">/</span>
        <span>{battle.name}</span>
      </div>

      <div className="war-detail-title-row">
        <div>
          <p className="war-card-kicker">Bitka #{battle.id}</p>
          <h1>{battle.name}</h1>
          <p className="war-detail-subtitle">
            {battle.attackerStateName}
            {battle.attackerIsDelegated ? ` (teritorija: ${battle.attackerTerritorialStateName})` : ''} napada{' '}
            {battle.defenderStateName}
            {battle.defenderIsDelegated ? ` (teritorija: ${battle.defenderTerritorialStateName})` : ''}
          </p>
        </div>
        <div className="war-detail-title-actions">
          <WarStatusBadge
            status={battle.status}
            activeLabel="U toku"
            completedLabel="Zavrsena"
            reason={battle.completionReasonLabel}
          />
          {isActive ? (
            <>
              <ConcludeAction battle={battle} role="attacker" isBusy={isBusy} onConclude={onConclude} />
              <ConcludeAction battle={battle} role="defender" isBusy={isBusy} onConclude={onConclude} />
            </>
          ) : null}
        </div>
      </div>

      <dl className="war-detail-facts">
        <div>
          <dt>Pocetak</dt>
          <dd>
            {formatWarDate(battle.createdYear, battle.createdMonth)} (potez {battle.createdTurnNumber})
          </dd>
        </div>
        <div>
          <dt>Odigrano krugova</dt>
          <dd>{battle.roundsPlayed}</dd>
        </div>
        <div>
          <dt>Ciljana teritorija</dt>
          <dd>{battle.targetTerritory} km2</dd>
        </div>
        <div>
          <dt>Zaledje napadaca</dt>
          <dd>{battle.backlineTerritory} km2</dd>
        </div>
        <div>
          <dt>Trenutni front</dt>
          <dd className={battle.frontPosition >= 0 ? 'positive' : 'negative'}>{formatTerritory(battle.frontPosition)}</dd>
        </div>
        {battle.status === 'completed' ? (
          <div>
            <dt>Ishod</dt>
            <dd>
              {battle.outcomeLabel} - {battle.completionReasonLabel} ({formatTerritory(battle.territoryTransfer)})
            </dd>
          </div>
        ) : (
          <div>
            <dt>Prag napadaca</dt>
            <dd>{battle.attackerThreshold} km2</dd>
          </div>
        )}
      </dl>

      {isActive ? (
        <div className="battle-conclude-hints">
          <p className={battle.canAttackerConclude ? 'positive' : 'muted-text'}>
            Napadac: {resolveConclusionHint(battle, 'attacker')}
          </p>
          <p className={battle.canDefenderConclude ? 'positive' : 'muted-text'}>
            Odbrana: {resolveConclusionHint(battle, 'defender')}
          </p>
        </div>
      ) : (
        <p className="battle-readonly-note">Zavrsena bitka je potpuno read-only i njeni rezultati su neizmenjivi.</p>
      )}
    </section>
  );
}

export default BattleDetailHeader;
