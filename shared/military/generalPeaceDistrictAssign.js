import { distanceKm } from './generalGeometry.js';
import { isManeuver, peaceAnchor } from './generalHierarchyTree.js';
import { districtWeight, weightedShares } from './generalMemberUnrest.js';

// Dodjela kopnenih jedinica vojnim okruzima (REQ-SW-812). Svaki okrug ima udio jedinica (ravnomjerno, visak
// prvim okruzima). Brigada ostaje u okrugu gdje je vecina njenih jedinica, pa se ne raspada; slobodne
// manevarske jedinice se uparuju u istom okrugu (jezgro nove brigade), a ostale zadrzavaju svoj okrug dok
// nije pun ili idu u okrug sa najvecim manjkom.

function brigadeIdOf(world, unit) {
  if (!unit || unit.parentId === null || unit.parentId === undefined) return null;
  const parent = (world.armyGroups ?? []).find((group) => group.id === unit.parentId);
  return parent && parent.type === 'holding' && !parent.isDefault && !parent.isBranch ? parent.id : null;
}

function majorityIndex(indexes, fallback) {
  const counts = new Map();
  indexes.forEach((index) => counts.set(index, (counts.get(index) ?? 0) + 1));
  return [...counts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0]?.[0] ?? fallback;
}

function assignUnitsToDistricts(world, model, component, blocks, seated) {
  const districts = model.byComponent.get(component);
  const total = model.unitCount.get(component) ?? blocks.length + seated.length;
  // Okrug u nemirnoj republici KF dobija veci udio (Issue #339, REQ-SW-865); bez KF udio je jednak.
  const shares = weightedShares(total, districts.map(districtWeight));
  const counts = districts.map(() => 0);
  const result = districts.map(() => []);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const indexOf = (cell) => model.districtOf(cell)?.index ?? 0;
  const give = (index, block) => {
    result[index].push(block);
    counts[index] += 1;
  };
  seated.forEach(({ post }) => { counts[indexOf(post.center)] += 1; });

  const loose = [];
  const brigades = new Map();
  blocks.forEach((block) => {
    const brigadeId = brigadeIdOf(world, units.get(block.unitIds[0]));
    if (brigadeId === null) loose.push(block);
    else brigades.set(brigadeId, [...(brigades.get(brigadeId) ?? []), block]);
  });
  for (const [brigadeId, members] of brigades) {
    const anchors = world.armyUnits.filter((unit) => unit.parentId === brigadeId && unit.cell !== null)
      .map((unit) => indexOf(peaceAnchor(unit)));
    const index = majorityIndex(anchors, indexOf(members[0].cell));
    members.forEach((block) => give(index, block));
  }

  // Slobodne jedinice: prvo manevarske. Okrug sa manjkom ima prednost; manevarska jedinica dopunjuje par
  // (okrug sa jednom slobodnom manevarskom), da nastane brigada; zatim ostaje u svom okrugu, pa najveci manjak.
  const looseManeuver = districts.map(() => 0);
  const maneuverOf = (block) => isManeuver(units.get(block.unitIds[0])?.unitType);
  const keptOf = (block) => {
    const unit = units.get(block.unitIds[0]);
    const order = unit?.order;
    return unit && order?.issuedBy === 'general' && order.type === 'garrison' ? indexOf(peaceAnchor(unit)) : null;
  };
  loose.sort((left, right) => Number(!maneuverOf(left)) - Number(!maneuverOf(right)) || left.id - right.id);
  for (const block of loose) {
    const maneuver = maneuverOf(block);
    const kept = keptOf(block);
    const ranked = districts.map((district, index) => ({
      index,
      open: shares[index] - counts[index] > 0 ? 0 : 1,
      pair: maneuver && looseManeuver[index] % 2 === 1 ? 0 : 1,
      kept: index === kept ? 0 : 1,
      gap: shares[index] - counts[index],
      km: distanceKm(world, block.cell, district.hq.center)
    })).sort((left, right) => left.open - right.open || left.pair - right.pair || left.kept - right.kept
      || right.gap - left.gap || left.km - right.km || left.index - right.index);
    give(ranked[0].index, block);
    if (maneuver) looseManeuver[ranked[0].index] += 1;
  }
  return result;
}

export { assignUnitsToDistricts, brigadeIdOf };
