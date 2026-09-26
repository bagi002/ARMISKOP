import BattleFrontLine from './BattleFrontLine';
import BattleStrengthComparison from './BattleStrengthComparison';
import { formatPoints, formatWarDate } from '../utils/simulationWarsUi';

function SideSummary({ role, name, side, active, isBusy, actions }) {
  const engaged = side.engagements.filter((entry) => entry.status === 'active').length;
  return (
    <article className={`battle-overview-side ${role}`}>
      <header><span>{role === 'attacker' ? 'Napad' : 'Odbrana'}</span><h3>{name}</h3></header>
      <dl>
        <div><dt>Preostalo sredstava</dt><dd>{side.remainingQuantity.toLocaleString('sr-Latn')}</dd></div>
        <div><dt>Ukupno izgubljeno</dt><dd>{side.losses.quantity.toLocaleString('sr-Latn')}</dd></div>
        <div><dt>Aktivne jedinice</dt><dd>{engaged}</dd></div>
      </dl>
      <p className="battle-overview-funds">Kopneni napad <strong>{formatPoints(side.groundPoints)}</strong>
        <span aria-hidden="true"> · </span>Protivvazdušni napad <strong>{formatPoints(side.airPoints)}</strong></p>
      {active ? <div className="battle-overview-actions">
        <button type="button" className="button secondary small" disabled={isBusy}
          onClick={() => actions.openReinforcement(role)}>Pošalji pojačanje</button>
        <button type="button" className="button ghost small" disabled={isBusy || engaged === 0}
          onClick={() => actions.openWithdrawal(role)}>Povuci jedinice</button>
      </div> : null}
    </article>
  );
}
function BattleOverview({ detail, actions, isBusy }) {
  const { battle, attacker, defender, simulation } = detail;
  return (
    <div className="battle-overview">
      {battle.status === 'active' ? <div className="battle-turn-notice">
        <div><strong>Stanje pred naredni krug</strong>
          <span>Predlog gubitaka i pomjeranja fronta odobravaš pri sljedećem potezu simulacije.</span></div>
        <span className="battle-date-chip">{formatWarDate(simulation.currentYear, simulation.currentMonth)}</span>
      </div> : null}
      <BattleFrontLine battle={battle} />
      <div className="battle-overview-sides">
        <SideSummary role="attacker" name={battle.attackerStateName} side={attacker}
          active={battle.status === 'active'} isBusy={isBusy} actions={actions} />
        <SideSummary role="defender" name={battle.defenderStateName} side={defender}
          active={battle.status === 'active'} isBusy={isBusy} actions={actions} />
      </div>
      <BattleStrengthComparison comparison={detail.strengthComparison}
        attackerName={battle.attackerStateName} defenderName={battle.defenderStateName} />
    </div>
  );
}
export default BattleOverview;
