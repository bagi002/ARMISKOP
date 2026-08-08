import { useEffect, useMemo, useState } from 'react';
import { filterStacksBySearchTerm, sortStacks } from '../utils/armyWeaponStackPresentationUi';
import { groupStacksByCategory } from '../utils/armyWeaponTreeUi';

const ALL_CATEGORIES = 'all';
const DEFAULT_SORT_CONFIG = { direction: 'desc', key: 'totalPoints' };

function resolveCategoryOptions(stacks) {
  const optionsByValue = new Map();

  for (const stack of stacks) {
    const label = stack.categoryLabel ?? stack.category ?? 'Nedefinisano';

    if (!optionsByValue.has(label)) {
      optionsByValue.set(label, 0);
    }

    optionsByValue.set(label, optionsByValue.get(label) + Number(stack.quantity ?? 0));
  }

  return [...optionsByValue.entries()]
    .sort((left, right) => left[0].localeCompare(right[0], 'sr'))
    .map(([label, quantity]) => ({ label, quantity }));
}

function useArmyStackTableView(detailStacks, resetKey) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  const [sortConfig, setSortConfig] = useState(DEFAULT_SORT_CONFIG);
  const [collapsedCategories, setCollapsedCategories] = useState(new Set());

  useEffect(() => {
    setSearchTerm('');
    setCategoryFilter(ALL_CATEGORIES);
    setCollapsedCategories(new Set());
  }, [resetKey]);

  const categoryOptions = useMemo(() => resolveCategoryOptions(detailStacks), [detailStacks]);

  const visibleStacks = useMemo(() => {
    const searchedStacks = filterStacksBySearchTerm(detailStacks, searchTerm);

    if (categoryFilter === ALL_CATEGORIES) {
      return searchedStacks;
    }

    return searchedStacks.filter((stack) => (stack.categoryLabel ?? stack.category) === categoryFilter);
  }, [categoryFilter, detailStacks, searchTerm]);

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

  const toggleCategory = (categoryLabel) =>
    setCollapsedCategories((previousLabels) => {
      const nextLabels = new Set(previousLabels);

      if (nextLabels.has(categoryLabel)) {
        nextLabels.delete(categoryLabel);
      } else {
        nextLabels.add(categoryLabel);
      }

      return nextLabels;
    });

  return {
    allCategoriesValue: ALL_CATEGORIES,
    categoryFilter,
    categoryGroups,
    categoryOptions,
    collapsedCategories,
    searchTerm,
    setCategoryFilter,
    setSearchTerm,
    sortConfig,
    toggleCategory,
    toggleSort,
    totalStackCount: detailStacks.length,
    visibleStackCount: visibleStacks.length
  };
}

export default useArmyStackTableView;
