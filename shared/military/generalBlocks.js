// Slobodne jedinice i blokovi generala (REQ-SW-391, REQ-SW-392).
// unit: { id, armyId, parentId, unitType, cell, strength, order, engagedBattleId, zone, phase, baseBound }.

// Naredjenje koje general smije zamijeniti: nema ga, njegovo je, ili je "drzi" nastalo po zavrsetku.
function isOrderFree(order) {
  if (!order) return true;
  if (order.forced) return false;
  if (order.issuedBy === 'general') return true;
  return order.type === 'hold' && Boolean(order.completedFrom);
}

function isGeneralFree(unit) {
  return unit.zone === 'active' && !unit.phase && !unit.engagedBattleId && unit.cell !== null && isOrderFree(unit.order);
}

function buildChildren(groups) {
  const childrenOf = new Map();
  groups.forEach((group) => {
    const key = group.parentId ?? null;
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(group);
  });
  return childrenOf;
}

function toBlock(id, units, kind) {
  return { id, unitIds: units.map((unit) => unit.id), cell: units[0].cell, strength: units.reduce((sum, unit) => sum + unit.strength, 0), kind };
}

// Blok: holding cije su sva djeca slobodne kopnene jedinice (drze se zajedno), inace pojedinacna jedinica.
// Avijacija je posebno (kind 'air'). Vid vojske (KoV, RV i PVO) nikada nije blok (REQ-SW-470).
function resolveFreeBlocks(world) {
  const unitById = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const childrenOf = buildChildren(world.armyGroups);
  const used = new Set();
  const blocks = [];
  world.armyGroups.filter((group) => group.type === 'holding' && !group.isDefault && !group.isBranch).forEach((holding) => {
    const children = childrenOf.get(holding.id) ?? [];
    const units = children.map((child) => unitById.get(child.id)).filter(Boolean);
    if (!units.length || units.length !== children.length) return;
    if (!units.every((unit) => isGeneralFree(unit) && !unit.baseBound)) return;
    units.forEach((unit) => used.add(unit.id));
    blocks.push(toBlock(holding.id, units, 'ground'));
  });
  world.armyUnits.forEach((unit) => {
    if (used.has(unit.id) || !isGeneralFree(unit)) return;
    blocks.push(toBlock(unit.id, [unit], unit.baseBound ? 'air' : 'ground'));
  });
  return blocks;
}

function sameTarget(order, payload) {
  const target = order?.target ?? {};
  if (payload.targetCityId !== undefined) return Number(target.cityId) === Number(payload.targetCityId);
  if (payload.targetBattleId !== undefined) return Number(target.battleId) === Number(payload.targetBattleId);
  if (payload.targetBaseId !== undefined) return Number(target.baseId) === Number(payload.targetBaseId);
  if (payload.targetCell !== undefined) return Number(target.cell) === Number(payload.targetCell);
  return true;
}

// Isto naredjenje generala se ne izdaje ponovo (izdavanje brise napredak kretanja).
function isSameGeneralOrder(units, payload) {
  return units.length > 0 && units.every((unit) => unit.order?.issuedBy === 'general'
    && unit.order.type === payload.type && sameTarget(unit.order, payload));
}

export { isGeneralFree, isOrderFree, isSameGeneralOrder, resolveFreeBlocks };
