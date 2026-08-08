const weaponPurchaseSortOptions = [
  { value: 'price_asc', label: 'Cijena (od nize ka visoj)' },
  { value: 'listed_year_desc', label: 'Godina (novije prvo)' },
  { value: 'attack_desc', label: 'ATK (vece prvo)' },
  { value: 'health_desc', label: 'HELTH (vece prvo)' },
  { value: 'defense_desc', label: 'DEF (vece prvo)' }
];

function resolveWeaponListedYear(weapon) {
  const listedYear = Number(weapon?.listedYear);

  if (Number.isInteger(listedYear) && listedYear > 0) {
    return listedYear;
  }

  const listedAtTimestamp = Date.parse(weapon?.listedAt ?? '');

  if (!Number.isFinite(listedAtTimestamp)) {
    return 0;
  }

  return new Date(listedAtTimestamp).getUTCFullYear();
}

function resolveWeaponListedYearLabel(weapon) {
  const listedYear = resolveWeaponListedYear(weapon);
  return listedYear > 0 ? String(listedYear) : 'N/A';
}

function resolveSortedMarketWeapons(weapons, sortKey) {
  const sortedWeapons = [...weapons];
  const byId = (left, right) => Number(left.id) - Number(right.id);

  if (sortKey === 'listed_year_desc') {
    return sortedWeapons.sort((left, right) => resolveWeaponListedYear(right) - resolveWeaponListedYear(left) || byId(left, right));
  }

  if (sortKey === 'attack_desc' || sortKey === 'health_desc' || sortKey === 'defense_desc') {
    const field = sortKey.replace('_desc', '');
    return sortedWeapons.sort((left, right) => Number(right[field] ?? 0) - Number(left[field] ?? 0) || byId(left, right));
  }

  return sortedWeapons.sort((left, right) => Number(left.price ?? 0) - Number(right.price ?? 0) || byId(left, right));
}

export { resolveSortedMarketWeapons, resolveWeaponListedYearLabel, weaponPurchaseSortOptions };
