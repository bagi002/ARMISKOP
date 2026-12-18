// Slobodne jedinice i blokovi generala (REQ-SW-391, REQ-SW-392, REQ-SW-530).
// unit: { id, armyId, parentId, unitType, cell, strength, order, engagedBattleId, zone, phase, baseBound }.

// Naredjenje koje general smije zamijeniti (REQ-SW-560):
// - nema naredjenja / generalovo / zavrseno "drzi"
// - staro bez issuedBy (legacy) — inace 50+ jedinica zauvek ide po starom putu
// Igrac/GM (issuedBy player|gm) i forced ostaju zakljucani.
function isOrderFree(order) {
  if (!order) return true;
  if (order.forced) return false;
  const issuer = order.issuedBy ?? null;
  if (issuer === 'player' || issuer === 'gm') return false;
  if (issuer === 'general' || issuer === null) return true;
  return order.type === 'hold' && Boolean(order.completedFrom);
}

function isGeneralFree(unit) {
  return unit.zone === 'active' && !unit.phase && !unit.engagedBattleId && unit.cell !== null && isOrderFree(unit.order);
}

// Stabilan rezervni sastav na mapi: u miru ide u garnizon svog grada (REQ-SW-501, REQ-SW-530).
function isPeaceFormationFree(unit) {
  return unit.zone === 'formation' && !unit.phase && !unit.engagedBattleId && unit.cell !== null && isOrderFree(unit.order);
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
  return {
    id,
    unitIds: units.map((unit) => unit.id),
    cell: units[0].cell,
    strength: units.reduce((sum, unit) => sum + unit.strength, 0),
    kind,
    zone: units[0].zone
  };
}

function canJoinHolding(units, freeCheck) {
  if (!units.length) return false;
  if (!units.every((unit) => freeCheck(unit) && !unit.baseBound)) return false;
  // Mjesoviti aktivni + rezervni sastav ne ide kao jedan blok.
  return new Set(units.map((unit) => unit.zone)).size === 1;
}

// Blok: holding cije su sva djeca slobodne kopnene jedinice (drze se zajedno), inace pojedinacna jedinica.
// Avijacija je posebno (kind 'air'). Vid vojske (KoV, RV i PVO) nikada nije blok (REQ-SW-470).
// options.includeFormation: u miru ukljuci i rezervni sastav (zone formation).
function resolveFreeBlocks(world, options = {}) {
  const includeFormation = options.includeFormation === true;
  const freeCheck = includeFormation
    ? (unit) => isGeneralFree(unit) || isPeaceFormationFree(unit)
    : isGeneralFree;
  const unitById = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const childrenOf = buildChildren(world.armyGroups);
  const used = new Set();
  const blocks = [];
  world.armyGroups.filter((group) => group.type === 'holding' && !group.isDefault && !group.isBranch).forEach((holding) => {
    const children = childrenOf.get(holding.id) ?? [];
    const units = children.map((child) => unitById.get(child.id)).filter(Boolean);
    if (!units.length || units.length !== children.length) return;
    if (!canJoinHolding(units, freeCheck)) return;
    units.forEach((unit) => used.add(unit.id));
    blocks.push(toBlock(holding.id, units, 'ground'));
  });
  world.armyUnits.forEach((unit) => {
    if (used.has(unit.id) || !freeCheck(unit)) return;
    blocks.push(toBlock(unit.id, [unit], unit.baseBound ? 'air' : 'ground'));
  });
  return blocks;
}

// Issue #232: u miru svaka jedinica (bataljon) dobija svoj garnizon; formacija (brigada, divizija, armija)
// je teritorijalna (generalHierarchyPlanner), pa se ne seli cijela u jedan grad. Isto i gerila i ustanici (REQ-SW-882).
function toUnitBlocks(world, blocks) {
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  return blocks.flatMap((block) => (block.unitIds.length === 1 ? [block] : block.unitIds.map((id) => {
    const unit = units.get(id);
    return { id, unitIds: [id], cell: unit.cell, strength: unit.strength, kind: block.kind, zone: unit.zone };
  })));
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

export { isGeneralFree, isOrderFree, isPeaceFormationFree, isSameGeneralOrder, resolveFreeBlocks, toUnitBlocks };
