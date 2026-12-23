import { armyCategoryLabels, resolveStackCategoryLabel } from './simulationArmyDetailsUi';
import { resolveStackTotalPoints } from './armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi';
import { resolveUnitFill } from './armyReviewUi';
import { AIR_CATEGORIES } from '../../../shared/military/branchBalancePolicy.js';

const AIR_CATEGORY_SET = new Set(AIR_CATEGORIES);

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

// Prikaz kartice Raspored (?layout=); stara adresa šeme vodi na Stablo.
function resolveArmyLayout(value) {
  return ['map', 'list'].includes(value) ? value : 'tree';
}

function resolveCategoryParam(value) {
  return armyCategoryLabels.some((category) => category.label === value) ? value : ALL_CATEGORIES;
}

// Kategorije cijele vojske: komadi, poeni, udio u poenima, udio sa naručenim i broj tipova (REQ-SW-1339).
function buildCategorySummary(army, incoming, incomingPointsByCategory = null) {
  const stacks = Array.isArray(army?.weaponStacks) ? army.weaponStacks : [];
  const totalPoints = stacks.reduce((sum, stack) => sum + resolveStackTotalPoints(stack), 0);
  const raw = armyCategoryLabels.map((category) => {
    const categoryStacks = stacks.filter((stack) => resolveStackCategoryLabel(stack) === category.label);
    const points = categoryStacks.reduce((sum, stack) => sum + resolveStackTotalPoints(stack), 0);
    const incomingPoints = Number(incomingPointsByCategory?.get?.(category.value) ?? 0);
    return {
      ...category,
      quantity: Number(army?.[category.key] ?? 0),
      points,
      incomingPoints,
      plannedPoints: points + incomingPoints,
      share: totalPoints > 0 ? (points / totalPoints) * 100 : 0,
      typeCount: new Set(categoryStacks.map((stack) => stack.name)).size,
      incoming: Number(incoming?.[category.key] ?? 0)
    };
  });
  const totalPlannedPoints = raw.reduce((sum, row) => sum + row.plannedPoints, 0);
  return raw.map((row) => ({
    ...row,
    plannedShare: totalPlannedPoints > 0 ? (row.plannedPoints / totalPlannedPoints) * 100 : 0
  }));
}

function formatBranchRatio(ground, air) {
  if (ground <= 0 && air <= 0) return '—';
  if (air <= 0) return 'samo KoV';
  if (ground <= 0) return 'samo RV i PVO';
  const ratio = ground / air;
  const formatted = ratio.toLocaleString('sr-RS', { minimumFractionDigits: ratio < 10 ? 1 : 0, maximumFractionDigits: ratio < 10 ? 1 : 0 });
  return `${formatted} : 1`;
}

// Odnos snage KoV i RV i PVO (trenutno i sa naručenim naoružanjem, REQ-SW-1339, #834).
function buildBranchBalance(categories) {
  const rows = Array.isArray(categories) ? categories : [];
  const sum = (predicate, key) => rows.filter(predicate).reduce((total, row) => total + (Number(row[key]) || 0), 0);
  const isAir = (row) => AIR_CATEGORY_SET.has(row.value);
  const isGround = (row) => !isAir(row);
  const groundPoints = sum(isGround, 'points');
  const airPoints = sum(isAir, 'points');
  const totalPoints = groundPoints + airPoints;
  const groundIncoming = sum(isGround, 'incomingPoints');
  const airIncoming = sum(isAir, 'incomingPoints');
  const groundPlanned = groundPoints + groundIncoming;
  const airPlanned = airPoints + airIncoming;
  const totalPlanned = groundPlanned + airPlanned;
  return {
    ground: {
      points: groundPoints,
      share: totalPoints > 0 ? (groundPoints / totalPoints) * 100 : 0,
      incomingPoints: groundIncoming,
      plannedPoints: groundPlanned,
      plannedShare: totalPlanned > 0 ? (groundPlanned / totalPlanned) * 100 : 0
    },
    air: {
      points: airPoints,
      share: totalPoints > 0 ? (airPoints / totalPoints) * 100 : 0,
      incomingPoints: airIncoming,
      plannedPoints: airPlanned,
      plannedShare: totalPlanned > 0 ? (airPlanned / totalPlanned) * 100 : 0
    },
    hasIncoming: groundIncoming > 0 || airIncoming > 0,
    ratioLabel: formatBranchRatio(groundPoints, airPoints),
    plannedRatioLabel: formatBranchRatio(groundPlanned, airPlanned)
  };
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

// Jedinice za prikaz „Snaga“ u Spisku: isti vid, filter i pretraga kao stablo; Rezerva je tu dok ništa nije zadato.
function listStrengthUnits(index, { branchRows, matched, view }) {
  const ids = new Set(branchRows.map((row) => row.id));
  return buildUnitRanking(index).filter((unit) => (unit.isDefault
    ? !matched && view.branch === 'all'
    : ids.has(Number(unit.id)) && (!matched || matched.has(Number(unit.id)))));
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

export { ALL_CATEGORIES, ARMY_VIEWS, buildBranchBalance, buildCategorySummary, buildUnitRanking, buildUnitRows, listStrengthUnits, resolveArmyLayout, resolveArmyView, resolveCategoryParam };
