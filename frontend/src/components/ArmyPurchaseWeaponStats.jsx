import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { formatRoundedNumber } from '../utils/displayNumber';
import { formatWeaponStat } from '../utils/procurementUi';

// Ista formula kao u vojsci; prikaz modela, bez pretpostavke o stanju buduce serije.
function ArmyPurchaseWeaponStats({ weapon, quantity }) {
  const points = resolveWeaponUnitPoints(weapon);
  const showTotal = Number.isInteger(quantity) && quantity > 0;
  const display = (value) => Number.isFinite(Number(value)) ? formatWeaponStat(value) : '—';

  return (
    <div className="army-purchase-power">
      <dl className="army-purchase-stats" aria-label="Poeni i karakteristike modela">
        <div className="army-purchase-points"><dt>Poeni / kom.</dt><dd>{display(points)}</dd></div>
        <div><dt>ATK</dt><dd>{display(weapon.attack)}</dd></div>
        <div><dt>DEF</dt><dd>{display(weapon.defense)}</dd></div>
        <div><dt>HP</dt><dd>{display(weapon.health)}</dd></div>
      </dl>
      {showTotal ? <p className="army-purchase-total-points">
        Za {formatRoundedNumber(quantity)} komada: <strong>{display(points * quantity)} poena</strong>
        <span>Po specifikaciji modela. Oprema ulazi u vojsku pri isporuči.</span>
      </p> : null}
    </div>
  );
}

export default ArmyPurchaseWeaponStats;
