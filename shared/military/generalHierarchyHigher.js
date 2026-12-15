// Organizacija vojske (Issue #258, REQ-SW-816): kompaktnije vise formacije i mjesoviti vazduhoplovni pukovi.
// - Divizija i armija nastaju od para najblizih formacija (2), a rastu pripajanjem do 4.
// - Kompaktnost ispred velicine: u miru divizija ili armija sa 4 clana mora stati u radijus svog nivoa,
//   a manja u dvostruki radijus; inace se rasformira i clanovi se ponovo grupisu u parove.
// - Armije nastaju tek kada vid ima bar 4 divizije.
// - RV i PVO: avioni i helikopteri su ista porodica (mjesoviti puk), PVO posebna.
const HIGHER_GROUP_SIZE = 2;
const COMPACT_CHILDREN = 4;
const DEFAULT_ARMY_MIN_DIVISIONS = 4;
// Vid RV i PVO je mali (obicno 4-8 jedinica), pa vazduhoplovna divizija nastaje vec od 6 jedinica.
const AIR_DIVISION_MIN_UNITS = 6;
const AIR_FAMILY = Object.freeze({ aviation: 'air', helicopter: 'air', air_defense: 'pvo' });

function airFamily(unitType) {
  return AIR_FAMILY[unitType] ?? unitType;
}

function sameAirFamily(left, right) {
  return airFamily(left.unitType) === airFamily(right.unitType);
}

// RV i PVO pokriva cijelu zemlju (REQ-SW-817): njegove formacije nisu vezane za okrug ni razmak.
function markAirBranch(tree, descendantsOf) {
  tree.branches.filter((branch) => branch.branchKind === 'air')
    .forEach((branch) => descendantsOf(branch).forEach((node) => { node.inAir = true; }));
}

// Granica razmaka formacije nivoa formationLevel sa childCount clanova (ctx.spreadKm = dvostruki radijusi u miru).
function spreadLimitKm(ctx, formationLevel, childCount) {
  const limit = ctx.spreadKm?.[formationLevel - 1] ?? Infinity;
  const compact = ctx.compactKm?.[formationLevel - 1];
  if (formationLevel < 2 || childCount < COMPACT_CHILDREN || compact === undefined) return limit;
  return Math.min(limit, compact);
}

// Najmanji broj jedinica vida za nivo (0 brigada, 1 divizija, 2 armija); armija broji divizije vida.
function meetsLevelThreshold(branch, level, { unitCount, divisionCount, params }) {
  if (level === 0) return unitCount >= params.brigadeMinUnits;
  if (level === 1) return unitCount >= (branch.branchKind === 'air' ? Math.min(AIR_DIVISION_MIN_UNITS, params.divisionMinUnits) : params.divisionMinUnits);
  return divisionCount >= (params.armyMinDivisions ?? DEFAULT_ARMY_MIN_DIVISIONS);
}

export {
  AIR_DIVISION_MIN_UNITS, COMPACT_CHILDREN, DEFAULT_ARMY_MIN_DIVISIONS, HIGHER_GROUP_SIZE,
  airFamily, markAirBranch, meetsLevelThreshold, sameAirFamily, spreadLimitKm
};
