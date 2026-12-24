import { resolveEffectivePrice } from './marketOffersUi';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

// Sortiranje ponuda kompanija u modalu vojske (REQ-SW-160).
const weaponPurchaseSortOptions = [
  { value: 'price_asc', label: 'Cijena (od niže ka višoj)' },
  { value: 'points_desc', label: 'Poeni po komadu (veće prvo)' },
  { value: 'lead_asc', label: 'Rok (odmah sa stanja prvo)' },
  { value: 'value_desc', label: 'Vrijednost za novac' },
  { value: 'attack_desc', label: 'ATK (veće prvo)' },
  { value: 'defense_desc', label: 'DEF (veće prvo)' },
  { value: 'health_desc', label: 'HP (veće prvo)' },
  { value: 'listed_desc', label: 'Najnovije na tržištu' }
];

function resolveLeadTurns(offer) {
  if (offer.freeStock > 0) return 0;
  return offer.leadTimeTurns ?? 999;
}

function resolveSortedOffers(offers, sortKey) {
  const sorted = [...offers];
  const byId = (left, right) => Number(left.id) - Number(right.id);
  if (sortKey === 'points_desc') return sorted.sort((left, right) =>
    (resolveWeaponUnitPoints(right) || 0) - (resolveWeaponUnitPoints(left) || 0) || byId(left, right));

  if (sortKey === 'lead_asc') return sorted.sort((left, right) => resolveLeadTurns(left) - resolveLeadTurns(right) || byId(left, right));
  if (sortKey === 'listed_desc') return sorted.sort((left, right) =>
    Number(right.listedTurn ?? right.launchedTurn ?? 0) - Number(left.listedTurn ?? left.launchedTurn ?? 0) || byId(left, right));
  if (sortKey === 'value_desc') return sorted.sort((left, right) => right.valueForMoney - left.valueForMoney || byId(left, right));
  if (['attack_desc', 'health_desc', 'defense_desc'].includes(sortKey)) {
    const field = sortKey.replace('_desc', '');
    return sorted.sort((left, right) => Number(right[field] ?? 0) - Number(left[field] ?? 0) || byId(left, right));
  }
  return sorted.sort((left, right) => resolveEffectivePrice(left) - resolveEffectivePrice(right) || byId(left, right));
}

export { resolveSortedOffers, weaponPurchaseSortOptions };
