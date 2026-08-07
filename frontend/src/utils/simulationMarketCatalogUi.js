function resolveMarketSortableValue(weapon, key) {
  if (key === 'category') {
    return weapon.categoryLabel ?? weapon.category;
  }

  if (key === 'listedAt') {
    const listedYear = Number(weapon.listedYear ?? 0);
    const listedMonth = Number(weapon.listedMonth ?? 0);

    if (
      Number.isInteger(listedYear) &&
      listedYear > 0 &&
      Number.isInteger(listedMonth) &&
      listedMonth >= 1 &&
      listedMonth <= 12
    ) {
      return listedYear * 100 + listedMonth;
    }

    return Date.parse(weapon.listedAt ?? '') || 0;
  }

  return weapon[key];
}

function filterAndSortMarketWeapons(marketWeapons, searchTerm, categoryFilter, sortConfig) {
  const normalizedSearchTerm = searchTerm.trim().toLowerCase();
  const searchFilteredWeapons = normalizedSearchTerm
    ? marketWeapons.filter((weapon) => {
        const searchableText = `${weapon.name} ${weapon.categoryLabel ?? weapon.category}`.toLowerCase();
        return searchableText.includes(normalizedSearchTerm);
      })
    : marketWeapons;
  const categoryFilteredWeapons =
    categoryFilter === 'all'
      ? searchFilteredWeapons
      : searchFilteredWeapons.filter((weapon) => weapon.category === categoryFilter);

  return [...categoryFilteredWeapons].sort((left, right) => {
    const leftValue = resolveMarketSortableValue(left, sortConfig.key);
    const rightValue = resolveMarketSortableValue(right, sortConfig.key);

    if (typeof leftValue === 'string' || typeof rightValue === 'string') {
      const comparison = String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'sr', {
        sensitivity: 'base'
      });
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    }

    const comparison = Number(leftValue ?? 0) - Number(rightValue ?? 0);
    return sortConfig.direction === 'asc' ? comparison : -comparison;
  });
}

export { filterAndSortMarketWeapons, resolveMarketSortableValue };
