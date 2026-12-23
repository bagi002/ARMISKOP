import GamePanel from '../ui/GamePanel';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { TURN_COST_ROWS, resolveArmyTurnCosts } from '../../utils/armyTurnCostsUi';

// Od cega se sastoji trosak po potezu: plate, odrzavanje i dospjele rate (REQ-SW-486).
function ArmyTurnCostsList({ army }) {
  const costs = resolveArmyTurnCosts(army);
  return (
    <ul className="army-turn-costs-list">
      {TURN_COST_ROWS.map((row) => (
        <li key={row.key} className={costs[row.key] > 0 ? '' : 'is-zero'}>
          <span>
            <strong>{row.label}</strong>
            <small>{row.rule}</small>
          </span>
          <b>{formatRoundedNumber(costs[row.key])} EUR</b>
        </li>
      ))}
    </ul>
  );
}

function ArmyTurnCostsCard({ army }) {
  const costs = resolveArmyTurnCosts(army);
  return (
    <GamePanel className="army-card army-turn-costs">
      <header className="army-card-head">
        <h2>Troškovi po potezu</h2>
        <strong className="army-card-head-value negative">−{formatRoundedNumber(costs.total)} EUR</strong>
      </header>
      <ArmyTurnCostsList army={army} />
    </GamePanel>
  );
}

export { ArmyTurnCostsList };
export default ArmyTurnCostsCard;
