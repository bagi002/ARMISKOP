import { distanceKm } from './generalGeometry.js';
import { descendantsOf } from './generalHierarchyTree.js';
import { resolvePeaceDistricts } from './generalPeaceDistricts.js';
import { spreadLimitKm } from './generalHierarchyHigher.js';

// Vojni okruzi za grupisanje u miru (REQ-SW-812): okrug cvora je okrug garnizona jedinice, a formacija
// pripada okrugu vecine svojih jedinica.
function majorityKey(keys) {
  const counts = new Map();
  keys.filter((key) => key !== null).forEach((key) => counts.set(key, (counts.get(key) ?? 0) + 1));
  return [...counts].sort((left, right) => right[1] - left[1] || String(left[0]).localeCompare(String(right[0])))[0]?.[0] ?? null;
}

function annotateDistricts(tree, model) {
  tree.branches.flatMap(descendantsOf).forEach((node) => {
    node.district = majorityKey(node.cells.map((cell) => model.districtKey(cell)));
  });
}

function resolveHierarchyDistricts(world, atPeace) {
  if (!atPeace || !world.cities?.length || !world.holderByCell || !world.ownStates) return null;
  return resolvePeaceDistricts(world);
}

// Issue #246: ostatak slobodnih kopnenih jedinica jednog okruga (bar 2) cini manju brigadu, da jedinice ne
// ostanu negrupisane: prvo manevarske, pa podrska dok sastav odgovara brigadi (fits). emit pravi grupu.
function formDistrictGroups(ctx, loose, { fits, emit, isManeuver, maxChildren }) {
  if (!ctx.districts) return;
  const byDistrict = new Map();
  loose.filter((node) => node.district !== null && !node.baseBound).forEach((node) => {
    byDistrict.set(node.district, [...(byDistrict.get(node.district) ?? []), node]);
  });
  for (const nodes of byDistrict.values()) {
    if (nodes.length < 2) continue;
    const ordered = [...nodes].sort((left, right) => Number(!isManeuver(left.unitType)) - Number(!isManeuver(right.unitType)) || left.id - right.id);
    const members = [];
    for (const node of ordered) {
      if (members.length >= maxChildren) break;
      if (fits([...members, node].map((entry) => entry.unitType))) members.push(node);
    }
    if (members.length >= 2) emit(members);
  }
}

function maxSpreadKm(world, cells) {
  let best = 0;
  cells.forEach((from, index) => cells.slice(index + 1).forEach((to) => { best = Math.max(best, distanceKm(world, from, to)); }));
  return best;
}

// Issue #246: formacija ne nastaje i ne prima clana ako bi prekoracila razmak zbog kojeg bi se u miru
// rasformirala (inace divizija nastaje, pa se rasformira, iz poteza u potez).
// Avijacija vezana za baze nema ogranicenje udaljenosti (REQ-SW-517).
// childCount: broj clanova formacije posle promjene (kompaktnost 4 clana, REQ-SW-816).
function withinSpread(ctx, nodes, formationLevel, childCount = nodes.length) {
  const limit = spreadLimitKm(ctx, formationLevel, childCount);
  if (limit === Infinity || nodes.every((node) => node.baseBound || node.inAir)) return true;
  return maxSpreadKm(ctx.world, nodes.flatMap((node) => node.cells)) <= limit;
}

export { annotateDistricts, formDistrictGroups, maxSpreadKm, resolveHierarchyDistricts, withinSpread };
