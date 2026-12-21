import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';
import { formatLeadTime, formatWeaponStat } from '../utils/procurementUi';
import { resolveEffectivePrice } from '../utils/marketOffersUi';
import { describeListing, resolveListedDate } from '../utils/productLifecycleUi';

function ArmyPurchaseOfferRow({ weapon, timeline, isSelected, onSelect }) {
  const listed = resolveListedDate(weapon, timeline);
  return (
    <button type="button" className={`army-purchase-row${isSelected ? ' is-selected' : ''}`}
      aria-pressed={isSelected} aria-label={`${weapon.name}, ${weapon.companyName}${weapon.unavailableReason ? `: ${weapon.unavailableReason}` : ''}`}
      disabled={Boolean(weapon.unavailableReason)} onClick={() => onSelect(String(weapon.id))}>
      <span className="army-purchase-row-name"><strong>{weapon.name}</strong><small>{weapon.companyName}</small>
        {listed ? <small className="army-purchase-row-listed">Na tržištu od <b>{listed.year}</b> · {describeListing(weapon)}</small> : null}
        {weapon.unavailableReason ? <small className="army-purchase-unavailable">{weapon.unavailableReason}</small> : null}</span>
      <span className="army-purchase-row-points"><strong>{formatWeaponStat(resolveWeaponUnitPoints(weapon))}</strong><small>poena / kom.</small></span>
      <span className="army-purchase-row-stats">
        <span><small>ATK</small><b>{formatWeaponStat(weapon.attack)}</b></span>
        <span><small>DEF</small><b>{formatWeaponStat(weapon.defense)}</b></span>
        <span><small>HP</small><b>{formatWeaponStat(weapon.health)}</b></span>
      </span>
      <span className="army-purchase-row-price"><strong>{formatRoundedCurrency(resolveEffectivePrice(weapon))}</strong>
        <small>{weapon.freeStock > 0 ? `${formatRoundedNumber(weapon.freeStock)} na stanju` : formatLeadTime(weapon)}</small>
        {weapon.maxOrderQuantity > 0 ? <small className="army-purchase-row-max">najviše {formatRoundedNumber(weapon.maxOrderQuantity)} kom.</small> : null}
        {weapon.capacityFull ? <small className="army-purchase-row-full">kapacitet zauzet · samo upit</small> : null}
        {weapon.negotiationHeldUnits > 0 ? <small>{formatRoundedNumber(weapon.negotiationHeldUnits)} kom. u otvorenim pregovorima</small> : null}</span>
      <span className="army-purchase-row-check" aria-hidden="true">{isSelected ? '✓' : '›'}</span>
    </button>
  );
}

export default ArmyPurchaseOfferRow;
