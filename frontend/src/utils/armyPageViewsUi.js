import { armyCategoryLabels, resolveStackCategoryLabel } from './simulationArmyDetailsUi';
import { resolveStackTotalPoints } from './armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi';
import { resolveUnitFill } from './armyReviewUi';

// Pod-kartice stranice vojske (?view=) (REQ-SW-271).
const ARMY_VIEWS = Object.freeze([
  { key: 'overview', label: 'Pregled', icon: 'overview' },
  { key: 'structure', label: 'Raspored', icon: 'structure' },
  { key: 'weapons', label: 'Naoružanje', icon: 'list' },
  { key: 'procurement', label: 'Nabavke', icon: 'market' },
  { key: 'general', label: 'General', icon: 'general' }
]);

const ALL_CATEGORIES = 'all';

function resolveArmyView(value) {
  return ARMY_VIEWS.some((view) => view.key === value) ? value : 'overview';
}

function resolveCategoryParam(value) {
  return armyCategoryLabels.some((category) => category.label === value) ? value : ALL_CATEGORIES;
}

// Kategorije cele vojske: komadi, poeni, udeo u poenima, broj tipova i narucene serije na putu.
function buildCategorySummary(army, incoming) {
  const stacks = Array.isArray(army?.weaponStacks) ? army.weaponStacks : [];
  const totalPoints = stacks.reduce((sum, stack) => sum + resolveStackTotalPoints(stack), 0);
  return armyCategoryLabels.map((category) => {
    const categoryStacks = stacks.filter((stack) => resolveStackCategoryLabel(stack) === category.label);
    const points = categoryStacks.reduce((sum, stack) => sum + resolveStackTotalPoints(stack), 0);
    return {
      ...category,
      quantity: Number(army?.[category.key] ?? 0),
      points,
      share: totalPoints > 0 ? (points / totalPoints) * 100 : 0,
      typeCount: new Set(categoryStacks.map((stack) => stack.name)).size,
      incoming: Number(incoming?.[category.key] ?? 0)
    };
  });
}

// Jedinice (ne holding grupe) po poenima, sa nazivom nadredjene grupe.
function buildUnitRanking(index) {
  return index.groups
    .filter((group) => group.type !== 'holding')
    .map((group) => {
      const parent = index.groupsById.get(Number(group.parentGroupId));
      return { ...group, displayName: resolveArmyGroupDisplayName(group), parentName: parent ? resolveArmyGroupDisplayName(parent) : '' };
    })
    .sort((left, right) => Number(right.points ?? 0) - Number(left.points ?? 0));
}

// Redovi tabele jedinica: popuna i manjak iz formacijske tablice; Rezerva je nema (REQ-SW-1336).
function buildUnitRows(units) {
  return units.map((unit) => ({
    ...unit,
    fill: unit.isDefault ? null : resolveUnitFill(unit),
    missing: unit.isDefault ? 0 : (unit.capacity ?? []).reduce((sum, entry) => sum + Math.max(0, Number(entry.missing) || 0), 0),
    weaponCount: Number(unit.totalWeaponCount ?? 0)
  }));
}

export { ALL_CATEGORIES, ARMY_VIEWS, buildCategorySummary, buildUnitRanking, buildUnitRows, resolveArmyView, resolveCategoryParam };
