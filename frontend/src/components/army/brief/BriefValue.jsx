import { useState } from 'react';
import { ARMY_ROOT_NODE_ID } from '../../../utils/armyCommandCenterUi';
import { ALL_CATEGORIES } from '../../../utils/armyPageViewsUi';
import { describeTurnCosts, resolveArmyTurnCosts } from '../../../utils/armyTurnCostsUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameModal, GamePanel } from '../../ui';
import ArmyBranchBalanceBar from '../ArmyBranchBalanceBar';
import ArmyReadinessCard from '../ArmyReadinessCard';
import ArmyTurnCostsCard from '../ArmyTurnCostsCard';

// „Koliko vrijedi i košta“ (REQ-SW-1421): borbeni poeni, odnos vidova i trošak po potezu. Klik na trošak otvara
// razradu troškova i spremnost naoružanja (REQ-SW-266, REQ-SW-486).
function BriefValue({ army, balance, onOpenView }) {
  const [isCostOpen, setCostOpen] = useState(false);
  const costs = resolveArmyTurnCosts(army);
  const points = Number(army.points ?? 0);
  const rawPoints = Number(army.rawPoints ?? points);
  return (
    <GamePanel className="ks-brief-panel ks-brief-value" aria-labelledby="pregled-vrijednost">
      <header className="army-card-head"><h2 id="pregled-vrijednost">Koliko vrijedi i košta</h2></header>
      <button type="button" className="ks-brief-figure" onClick={() => onOpenView('weapons', { node: ARMY_ROOT_NODE_ID, cat: ALL_CATEGORIES })}
        title="Snaga aktivnih jedinica (rezervni sastav 60%, Rezerva bez ljudstva 0%). Klik otvara naoružanje cijele vojske.">
        <span>Borbeni poeni</span>
        <strong>{formatRoundedNumber(points)}</strong>
        {Math.abs(rawPoints - points) >= 0.5 ? <small>sa Rezervom {formatRoundedNumber(rawPoints)}</small> : null}
      </button>
      <ArmyBranchBalanceBar balance={balance} />
      <button type="button" className="ks-brief-figure is-cost" aria-haspopup="dialog" onClick={() => setCostOpen(true)} title="Otvori razradu troškova i spremnost">
        <span>Trošak po potezu</span>
        <strong>{formatRoundedNumber(costs.total)} EUR</strong>
        <small>{describeTurnCosts(costs)} · razrada ›</small>
      </button>
      <GameModal isOpen={isCostOpen} title="Troškovi i spremnost" size="wide" className="ks-brief-costs" onClose={() => setCostOpen(false)}>
        <ArmyTurnCostsCard army={army} />
        <ArmyReadinessCard upkeep={army.upkeep} />
      </GameModal>
    </GamePanel>
  );
}

export default BriefValue;
