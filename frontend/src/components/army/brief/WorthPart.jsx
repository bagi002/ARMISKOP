import { useId, useState } from 'react';
import { resolveArmyTurnCosts } from '../../../utils/armyTurnCostsUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import ArmyBranchBalanceBar from '../ArmyBranchBalanceBar';
import ArmyReadinessCard from '../ArmyReadinessCard';
import { ArmyTurnCostsList } from '../ArmyTurnCostsCard';
import CategoryWorth from './CategoryWorth';

// Koliko vrijedi i košta (REQ-SW-1431): poeni, odnos vidova, snaga po naoružanju (REQ-SW-1462) i trošak po potezu. Klik na trošak otvara od čega se sastoji i spremnost.
function WorthPart({ army, balance, categories, onOpenCategory }) {
  const [isOpen, setOpen] = useState(false);
  const detailsId = useId();
  const costs = resolveArmyTurnCosts(army);
  const points = Number(army.points ?? 0);
  const rawPoints = Number(army.rawPoints ?? points);
  return (
    <section className="ks-panel ks-army-part is-worth" aria-labelledby="pregled-vrijedi">
      <header><h2 id="pregled-vrijedi">Koliko vrijedi i košta</h2></header>
      <dl className="ks-army-sum">
        <div title="Snaga aktivnih jedinica: rezervni sastav vrijedi 60%, a Rezerva bez ljudstva ništa. Isti račun kao u Državi i UN-u.">
          <dd>{formatRoundedNumber(points)}</dd><dt>borbenih poena</dt>
        </div>
        {Math.abs(rawPoints - points) >= 0.5 ? <div className="is-minor"><dd>{formatRoundedNumber(rawPoints)}</dd><dt>sa Rezervom</dt></div> : null}
      </dl>
      <ArmyBranchBalanceBar balance={balance} />
      <CategoryWorth categories={categories} onOpenCategory={onOpenCategory} />
      <button type="button" className="ks-army-cost" aria-expanded={isOpen} aria-controls={detailsId} onClick={() => setOpen(!isOpen)}>
        <span>Trošak po potezu</span>
        <strong>{formatRoundedNumber(costs.total)} EUR</strong>
        <small>{isOpen ? 'Sakrij razradu ▴' : 'Od čega se sastoji i spremnost ▾'}</small>
      </button>
      <div id={detailsId} className="ks-army-cost-details" hidden={!isOpen}>
        {isOpen ? <><ArmyTurnCostsList army={army} /><ArmyReadinessCard upkeep={army.upkeep} /></> : null}
      </div>
    </section>
  );
}

export default WorthPart;
