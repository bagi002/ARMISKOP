import { useEffect, useMemo, useState } from 'react';
import { filterRenewalStacks, filterStacksBySearchTerm, resolveCategoryTotals, sortStacks } from '../utils/armyWeaponStackPresentationUi';
import { groupStacksByCategory } from '../utils/armyWeaponTreeUi';
import { resolveCategoryParam } from '../utils/armyPageViewsUi';
import { resolveStackCategoryLabel } from '../utils/simulationArmyDetailsUi';

const ALL_CATEGORIES = 'all';
const DEFAULT_SORT_CONFIG = { direction: 'desc', key: 'totalPoints' };

function resolveCategoryOptions(stacks) {
  return groupStacksByCategory(stacks)
    .map(([label, categoryStacks]) => ({ label, ...resolveCategoryTotals(categoryStacks), typeCount: categoryStacks.length }));
}

// requestedCategory: null = najjaca kategorija cvora po poenima, 'all' = sve, inace naziv kategorije (REQ-SW-271).
function resolveActiveCategory(requestedCategory, options) {
  if (requestedCategory === ALL_CATEGORIES) return ALL_CATEGORIES;
  if (options.some((option) => option.label === requestedCategory)) return requestedCategory;
  const strongest = [...options].sort((left, right) => right.points - left.points)[0];
  return strongest ? strongest.label : ALL_CATEGORIES;
}

// renewalIds: samo oprema za obnovu, iz svih kategorija (REQ-SW-1431); null je cijeli inventar.
function useArmyStackTableView(detailStacks, resetKey, requestedCategory, desk, renewalIds = null) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState(DEFAULT_SORT_CONFIG);

  useEffect(() => {
    setSearchTerm('');
  }, [resetKey]);

  const categoryOptions = useMemo(() => resolveCategoryOptions(detailStacks), [detailStacks]);
  const validCategory = resolveCategoryParam(requestedCategory);
  const activeCategory = desk && validCategory !== ALL_CATEGORIES ? validCategory : resolveActiveCategory(requestedCategory, categoryOptions);

  const visibleStacks = useMemo(() => {
    const searchedStacks = filterStacksBySearchTerm(renewalIds ? filterRenewalStacks(detailStacks, renewalIds) : detailStacks, searchTerm);
    if (renewalIds || activeCategory === ALL_CATEGORIES || searchTerm.trim()) return searchedStacks;
    return searchedStacks.filter((stack) => resolveStackCategoryLabel(stack) === activeCategory);
  }, [activeCategory, detailStacks, renewalIds, searchTerm]);

  const categoryGroups = useMemo(
    () => groupStacksByCategory(visibleStacks).map(([label, stacks]) => [label, sortStacks(stacks, sortConfig)]),
    [sortConfig, visibleStacks]
  );

  const toggleSort = (columnKey) =>
    setSortConfig((previousConfig) => {
      if (previousConfig.key !== columnKey) {
        return { direction: columnKey === 'name' ? 'asc' : 'desc', key: columnKey };
      }
      return { direction: previousConfig.direction === 'asc' ? 'desc' : 'asc', key: columnKey };
    });

  return {
    activeCategory,
    allCategoriesValue: ALL_CATEGORIES,
    categoryGroups,
    categoryOptions,
    isSearching: searchTerm.trim().length > 0,
    searchTerm,
    setSearchTerm,
    sortConfig,
    resetSort: () => setSortConfig(DEFAULT_SORT_CONFIG),
    toggleSort,
    totalStackCount: detailStacks.length,
    visibleStackCount: visibleStacks.length
  };
}

export default useArmyStackTableView;
