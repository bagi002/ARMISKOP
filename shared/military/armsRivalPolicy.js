// Rival u trci naoruzanja (Issue #367, REQ-SW-886): drzava u miru prati jaku susjednu silu slicne velicine
// (npr. Rumunija SFRJ, ali ne Makedonija Grcku). Rival nije prijateljski, a nasa teritorija je bar minSizeRatio
// njegove. Cilj snage je udio snage rivala puta min(1, odnos teritorija), a jedan korak trazi najvise
// maxStep iznad sadasnje snage, pa se zaostatak zatvara postepeno.
const ARMS_RIVAL = Object.freeze({
  minSizeRatio: 0.6,
  friendlyRelation: 40,
  hostileRelation: -20,
  share: 0.85,
  hostileShare: 1,
  maxStep: 1.2
});

function powerOf(world, stateId) {
  return Number(world.confederationOf?.get(Number(stateId)) ?? stateId);
}

// Teritorija i snaga po sili (konfederacija sa clanicama ili drzava sama).
function totalsByPower(world) {
  const cells = new Map();
  const strength = new Map();
  world.cellCounts.forEach((count, stateId) => {
    const power = powerOf(world, stateId);
    cells.set(power, (cells.get(power) ?? 0) + Number(count || 0));
  });
  world.units.forEach((unit) => {
    const power = powerOf(world, unit.stateId);
    strength.set(power, (strength.get(power) ?? 0) + (unit.strength ?? 0));
  });
  return { cells, strength };
}

function relationTo(world, powerId) {
  return typeof world.relationOf === 'function' ? Number(world.relationOf(world.stateId, powerId)) || 0 : 0;
}

// powers = susjedne sile (resolveNeighborPowers); vraca { target, rivalId, share, sizeRatio } ili null.
function resolveRivalTarget(world, powers, ownCells, ownStrength) {
  if (!powers?.size || ownCells <= 0) return null;
  const totals = totalsByPower(world);
  let best = null;
  powers.forEach((powerId) => {
    const relation = relationTo(world, powerId);
    if (relation >= ARMS_RIVAL.friendlyRelation) return;
    const sizeRatio = ownCells / Math.max(1, totals.cells.get(powerId) ?? 0);
    if (sizeRatio < ARMS_RIVAL.minSizeRatio) return;
    const share = relation <= ARMS_RIVAL.hostileRelation ? ARMS_RIVAL.hostileShare : ARMS_RIVAL.share;
    const full = (totals.strength.get(powerId) ?? 0) * share * Math.min(1, sizeRatio);
    if (!best || full > best.full) best = { rivalId: powerId, full, share, sizeRatio: Math.round(sizeRatio * 100) / 100 };
  });
  if (!best || best.full <= ownStrength) return null;
  const target = Math.min(best.full, Math.max(ownStrength, 1) * ARMS_RIVAL.maxStep);
  return { ...best, target };
}

export { ARMS_RIVAL, resolveRivalTarget };
