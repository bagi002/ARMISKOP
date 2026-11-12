import BattleContactStrength from './BattleContactStrength';
import BattleFrontLine from './BattleFrontLine';
import BattleStrengthComparison from './BattleStrengthComparison';
import BattleSurroundingsMap from './map/BattleSurroundingsMap';
import { formatPoints, formatWarDate } from '../utils/simulationWarsUi';

function SideSummary({ role, name, side, active, isBusy, canWithdraw, actions }) {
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
      {active && canWithdraw ? <div className="battle-overview-actions">
        <button type="button" className="button ghost small" disabled={isBusy || engaged === 0}
          onClick={() => actions.openWithdrawal(role)}>Povuci jedinice</button>
      </div> : null}
    </article>
  );
}

// Pregled bitke: bitka susreta (REQ-SW-354, REQ-SW-360) prikazuje snagu prema pragovima i mapu okoline;
// pojacanja dolaze kretanjem jedinica na mapi, ne iz ovog ekrana.
function BattleOverview({ detail, actions, isBusy, canAct = () => true }) {
  const { battle, attacker, defender, simulation, contact } = detail;
  const isActive = battle.status === 'active';
  const engagedGroupIds = [...attacker.engagements, ...defender.engagements]
    .filter((entry) => entry.status === 'active' && entry.groupId !== null).map((entry) => entry.groupId);
  return (
    <div className="battle-overview">
      {isActive ? <div className="battle-turn-notice">
        <div><strong>Stanje pred naredni krug</strong>
          <span>{contact
            ? 'Predlog gubitaka odobravaš pri sljedećem potezu. Nove jedinice ulaze u bitku dolaskom u njen radijus na mapi.'
            : 'Predlog gubitaka i pomjeranja fronta odobravaš pri sljedećem potezu simulacije.'}</span></div>
        <span className="battle-date-chip">{formatWarDate(simulation.currentYear, simulation.currentMonth)}</span>
      </div> : null}
      {contact ? <BattleContactStrength contact={contact} battle={battle} /> : <BattleFrontLine battle={battle} />}
      {contact?.centerCell !== null && contact?.centerCell !== undefined ? (
        <BattleSurroundingsMap simulationId={simulation.id} centerCell={contact.centerCell} engagedGroupIds={engagedGroupIds} />
      ) : null}
      <div className="battle-overview-sides">
        <SideSummary role="attacker" name={battle.attackerStateName} side={attacker}
          active={isActive} isBusy={isBusy} canWithdraw={canAct('attacker')} actions={actions} />
        <SideSummary role="defender" name={battle.defenderStateName} side={defender}
          active={isActive} isBusy={isBusy} canWithdraw={canAct('defender')} actions={actions} />
      </div>
      <BattleStrengthComparison comparison={detail.strengthComparison}
        attackerName={battle.attackerStateName} defenderName={battle.defenderStateName} />
    </div>
  );
}
export default BattleOverview;
