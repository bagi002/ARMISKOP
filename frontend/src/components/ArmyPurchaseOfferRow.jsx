import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';
import { formatLeadTime } from '../utils/procurementUi';
import { resolveEffectivePrice } from '../utils/marketOffersUi';

function ArmyPurchaseOfferRow({ weapon, isSelected, onSelect }) {
  return (
    <button type="button" className={`army-purchase-row${isSelected ? ' is-selected' : ''}`}
      aria-pressed={isSelected} aria-label={`${weapon.name}, ${weapon.companyName}${weapon.unavailableReason ? `: ${weapon.unavailableReason}` : ''}`}
      disabled={Boolean(weapon.unavailableReason)} onClick={() => onSelect(String(weapon.id))}>
      <span className="army-purchase-row-name"><strong>{weapon.name}</strong><small>{weapon.companyName}</small>
        {weapon.unavailableReason ? <small className="army-purchase-unavailable">{weapon.unavailableReason}</small> : null}</span>
      <span className="army-purchase-row-points"><strong>{formatRoundedNumber(resolveWeaponUnitPoints(weapon))}</strong><small>poena / kom.</small></span>
      <span className="army-purchase-row-stats">
        <span><small>ATK</small><b>{formatRoundedNumber(weapon.attack)}</b></span>
        <span><small>DEF</small><b>{formatRoundedNumber(weapon.defense)}</b></span>
        <span><small>HP</small><b>{formatRoundedNumber(weapon.health)}</b></span>
      </span>
      <span className="army-purchase-row-price"><strong>{formatRoundedCurrency(resolveEffectivePrice(weapon))}</strong>
        <small>{weapon.freeStock > 0 ? `${formatRoundedNumber(weapon.freeStock)} na stanju` : formatLeadTime(weapon)}</small></span>
      <span className="army-purchase-row-check" aria-hidden="true">{isSelected ? '✓' : '›'}</span>
    </button>
  );
}

export default ArmyPurchaseOfferRow;
