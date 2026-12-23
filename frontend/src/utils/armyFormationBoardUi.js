import { FAR_KM } from '../../../shared/military/thoroughRegroupPlanner.js';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi.js';
import { buildNodeFormation } from './armyNodeFormationUi.js';
import { distanceKm, resolveSpread } from './armyFormationPositionsUi.js';
import { armyCategoryLabels } from './simulationArmyDetailsUi.js';

// Spisak formacija i jedinica vojske (REQ-SW-1361): redovi stabla, izbor više redova i filteri.
const FAR_FROM_FORMATION_KM = FAR_KM;

const BOARD_FILTERS = Object.freeze([
  { key: 'all', label: 'Sve', matches: () => true },
  { key: 'short', label: 'Fali oprema', matches: (row) => row.missing > 0 },
  { key: 'far', label: 'Daleko od formacije', matches: (row) => row.distance !== null && row.distance >= FAR_FROM_FORMATION_KM },
  { key: 'reserve', label: 'Rezervni sastav', matches: (row) => row.group.zone === 'formation' },
  { key: 'battle', label: 'U bici', matches: (row) => row.group.engagedBattleId != null }
]);

const childrenOf = (index, id) => index.childrenByParent.get(Number(id)) ?? [];

function listSubtree(index, id) {
  const ids = [Number(id)];
  for (let at = 0; at < ids.length; at += 1) childrenOf(index, ids[at]).forEach((child) => { if (!ids.includes(Number(child.id))) ids.push(Number(child.id)); });
  return ids;
}

function listUnits(index, id) {
  return listSubtree(index, id).map((entry) => index.groupsById.get(entry)).filter((group) => group && group.type === 'unit' && !group.isDefault);
}

function resolveKind(group) {
  if (group.branchKind) return 'branch';
  return group.type === 'holding' ? 'formation' : 'unit';
}

function buildRow(index, group, depth, parentCenter, positions) {
  const units = listUnits(index, group.id);
  const formation = buildNodeFormation(index, group);
  const kind = resolveKind(group);
  const { center, range } = resolveSpread(units, positions);
  return {
    id: Number(group.id), group, depth, kind, center, range,
    name: resolveArmyGroupDisplayName(group),
    parentId: group.parentGroupId === null ? null : Number(group.parentGroupId),
    unitCount: units.length,
    childCount: childrenOf(index, group.id).length,
    fill: formation?.fillRatio ?? null,
    missing: formation?.missing ?? 0,
    supply: formation?.rowByCategory ?? new Map(),
    points: Number(group.points ?? 0),
    weapons: Number(group.totalWeaponCount ?? 0),
    personnel: Number(group.totalPersonnel ?? group.personnel ?? 0),
    city: group.locationName ?? '',
    // Vid vojske nije formacija na terenu, pa se udaljenost do njega ne računa.
    distance: kind === 'branch' ? null : distanceKm(center, parentCenter)
  };
}

// Svi redovi redom stabla, bez Rezerve; skupljanje i filter se primjenjuju poslije.
function buildBoardRows(index, positions = null) {
  const rows = [];
  const visit = (group, depth, parentCenter) => {
    if (group.isDefault || rows.some((row) => row.id === Number(group.id))) return;
    const row = buildRow(index, group, depth, parentCenter, positions);
    rows.push(row);
    const center = row.kind === 'formation' && row.unitCount > 1 ? row.center : null;
    childrenOf(index, group.id).forEach((child) => visit(child, depth + 1, center));
  };
  // Vidovi vojske prvi, pa ostale grupe na vrhu, istim redom kao u šemi.
  [...index.rootGroups].sort((left, right) => Number(Boolean(right.branchKind)) - Number(Boolean(left.branchKind))).forEach((group) => visit(group, 0, null));
  return rows;
}

// Redovi koje filter i pretraga pogađaju; null znači da ništa nije zadato.
function matchBoardRows(rows, { filter = 'all', search = '' } = {}) {
  const term = search.trim().toLocaleLowerCase('sr');
  if (filter === 'all' && !term) return null;
  const { matches } = BOARD_FILTERS.find((entry) => entry.key === filter) ?? BOARD_FILTERS[0];
  return new Set(rows.filter((row) => (filter === 'all' || row.kind === 'unit') && matches(row)
    && (!term || `${row.name} ${row.city}`.toLocaleLowerCase('sr').includes(term))).map((row) => row.id));
}

// Filter i pretraga gledaju jedinice; formacije ostaju vidljive kao zaglavlja pogođenih jedinica.
function filterBoardRows(rows, { filter = 'all', search = '', collapsed = new Set() } = {}) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const ancestors = (row) => {
    const ids = [];
    for (let parent = byId.get(row.parentId); parent && !ids.includes(parent.id); parent = byId.get(parent.parentId)) ids.push(parent.id);
    return ids;
  };
  const matched = matchBoardRows(rows, { filter, search });
  if (!matched) return rows.filter((row) => !ancestors(row).some((id) => collapsed.has(id)));
  const kept = new Set();
  rows.filter((row) => matched.has(row.id)).forEach((row) => [row.id, ...ancestors(row)].forEach((id) => kept.add(id)));
  return rows.filter((row) => kept.has(row.id));
}

function countFilters(rows) {
  const units = rows.filter((row) => row.kind === 'unit');
  return Object.fromEntries(BOARD_FILTERS.map(({ key, matches }) => [key, units.filter(matches).length]));
}

// Izabrana formacija već nosi svoje podređene, pa radnja ide samo na najviše izabrane grupe.
function resolveSelectionRoots(index, selectedIds) {
  const selected = new Set([...selectedIds].map(Number).filter((id) => index.groupsById.has(id)));
  return [...selected].filter((id) => {
    const seen = new Set();
    for (let parent = index.groupsById.get(id)?.parentGroupId; parent !== null && parent !== undefined && !seen.has(Number(parent)); parent = index.groupsById.get(Number(parent))?.parentGroupId) {
      if (selected.has(Number(parent))) return false;
      seen.add(Number(parent));
    }
    return true;
  });
}

// Klik bira jedan red, Ctrl/kvadratić dodaje ili skida, Shift bira opseg vidljivih redova od posljednjeg klika.
function nextSelection(current, rowId, { additive = false, range = false, anchorId = null, visibleIds = [] } = {}) {
  if (range && anchorId !== null) {
    const from = visibleIds.indexOf(anchorId);
    const to = visibleIds.indexOf(rowId);
    if (from >= 0 && to >= 0) return new Set([...(additive ? current : []), ...visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1)]);
  }
  if (!additive) return new Set([rowId]);
  const next = new Set(current);
  if (!next.delete(rowId)) next.add(rowId);
  return next;
}

// Zbir izbora: jedinice bez ponavljanja, popuna i manjak po kategoriji uz ono što Rezerva ima.
function summarizeSelection(index, selectedIds, positions = null) {
  const roots = resolveSelectionRoots(index, selectedIds);
  const units = roots.flatMap((id) => listUnits(index, id));
  const reserve = index.groups.find((group) => group.isDefault) ?? null;
  const supply = armyCategoryLabels.map((category) => {
    const entries = units.map((unit) => unit.capacity?.find((entry) => entry.category === category.value)).filter(Boolean);
    const sum = (key) => entries.reduce((total, entry) => total + Math.max(0, Number(entry[key]) || 0), 0);
    return { ...category, current: sum('current'), maximum: sum('maximum'), missing: sum('missing'), reserve: Number(reserve?.[category.key] ?? 0) };
  });
  const maximum = supply.reduce((total, row) => total + row.maximum, 0);
  const missing = supply.reduce((total, row) => total + row.missing, 0);
  return {
    roots, units, supply, missing,
    fill: maximum > 0 ? 1 - missing / maximum : null,
    points: units.reduce((total, unit) => total + Number(unit.points ?? 0), 0),
    personnel: units.reduce((total, unit) => total + Number(unit.totalPersonnel ?? unit.personnel ?? 0), 0),
    cities: [...new Set(units.map((unit) => unit.locationName).filter(Boolean))],
    ...resolveSpread(units, positions)
  };
}

// Naslov izbora u ploči i u traci preko cijelog ekrana.
function describeSelection(index, roots) {
  if (roots.length === 1) return resolveArmyGroupDisplayName(index.groupsById.get(roots[0]));
  const holdings = roots.filter((id) => index.groupsById.get(id).type === 'holding').length;
  const units = roots.length - holdings;
  return `Izabrano: ${[units ? `jedinica ${units}` : '', holdings ? `formacija ${holdings}` : ''].filter(Boolean).join(', ')}`;
}

export {
  BOARD_FILTERS, FAR_FROM_FORMATION_KM, buildBoardRows, countFilters, describeSelection, filterBoardRows, listSubtree, listUnits,
  matchBoardRows, nextSelection, resolveSelectionRoots, summarizeSelection
};
