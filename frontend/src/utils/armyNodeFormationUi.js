import { armyCategoryLabels } from './simulationArmyDetailsUi';
import { resolveSubtreeGroupIds } from './armyWeaponTreeUi';

// Jedinice sa formacijskom tablicom ispod cvora; cijela vojska daje sve jedinice van Rezerve (REQ-SW-483).
function resolveFormationUnits(index, node) {
  const groups = Array.isArray(index?.groups) ? index.groups : [];
  const subtree = node.isArmyRoot ? null : resolveSubtreeGroupIds(index.childrenByParent, node.id);
  return groups.filter((group) =>
    group.type === 'unit'
    && !group.isDefault
    && Array.isArray(group.capacity)
    && (!subtree || subtree.has(Number(group.id))));
}

// Zbirna formacijska tablica cvora: po kategoriji ima / maksimum / nedostaje / visak, popunjenost
// (kao u backendu: visak jedne jedinice ne pokriva manjak druge) i broj jedinica sa manjkom.
function buildNodeFormation(index, node) {
  if (!node || !index) return null;
  const units = resolveFormationUnits(index, node);
  if (units.length === 0) return null;

  let filled = 0;
  let maximumTotal = 0;
  const shortUnitIds = new Set();
  const rows = armyCategoryLabels.map((category) => {
    const row = { ...category, current: 0, maximum: 0, missing: 0, excess: 0 };
    for (const unit of units) {
      const entry = unit.capacity.find((candidate) => candidate.category === category.value);
      if (!entry) continue;
      const current = Math.max(0, Number(entry.current ?? 0));
      const maximum = Math.max(0, Number(entry.maximum ?? 0));
      row.current += current;
      row.maximum += maximum;
      row.missing += Math.max(0, Number(entry.missing ?? 0));
      row.excess += Math.max(0, Number(entry.excess ?? 0));
      filled += Math.min(current, maximum);
      maximumTotal += maximum;
      if (Number(entry.missing ?? 0) > 0) shortUnitIds.add(Number(unit.id));
    }
    return row;
  });

  return {
    rows,
    rowByCategory: new Map(rows.map((row) => [row.value, row])),
    fillRatio: maximumTotal > 0 ? filled / maximumTotal : null,
    missing: rows.reduce((sum, row) => sum + row.missing, 0),
    excess: rows.reduce((sum, row) => sum + row.excess, 0),
    unitsShort: shortUnitIds.size,
    unitCount: units.length
  };
}

function resolveFillTone(fillRatio) {
  if (fillRatio === null || fillRatio === undefined) return '';
  if (fillRatio >= 0.9) return 'good';
  return fillRatio < 0.6 ? 'bad' : 'warn';
}

function formatFillPercent(fillRatio) {
  return fillRatio === null || fillRatio === undefined ? '-' : `${Math.round(fillRatio * 100)}%`;
}

// Popuna sa manjkom nije 100%: komadi koji fale ne smiju nestati u zaokruživanju (REQ-SW-1361).
function formatFillWithShortage(fillRatio, missing) {
  return missing > 0 && fillRatio !== null && Math.round(fillRatio * 100) >= 100 ? '99%' : formatFillPercent(fillRatio);
}

// Plocice kategorija cvora: komadi, poeni, udio u poenima i red formacije kada postoji (REQ-SW-483).
function buildNodeCategoryTiles(node, formation) {
  const totalPoints = Number(node?.points ?? 0);
  return armyCategoryLabels
    .map((category) => {
      const points = Number(node?.categoryPoints?.[category.value] ?? 0);
      const row = formation?.rowByCategory.get(category.value) ?? null;
      return {
        ...category,
        count: Number(node?.[category.key] ?? 0),
        points,
        share: totalPoints > 0 ? (points / totalPoints) * 100 : 0,
        maximum: row?.maximum ?? 0,
        missing: row?.missing ?? 0,
        excess: row?.excess ?? 0
      };
    })
    .filter((tile) => tile.count > 0 || tile.maximum > 0);
}

export { buildNodeCategoryTiles, buildNodeFormation, formatFillPercent, formatFillWithShortage, resolveFillTone };
