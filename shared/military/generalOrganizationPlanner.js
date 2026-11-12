import { resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { isGeneralFree, resolveFreeBlocks } from './generalBlocks.js';
import { distanceKm, resolveFrontCells } from './generalGeometry.js';
import { activeUnits } from './generalLogisticsPlanner.js';

// Reorganizacija (REQ-SW-396) i rezervni sastav (REQ-SW-398).
const MERGE_KM = 30;
const GROUP_SIZE = 3;
const MAX_GROUPINGS = 2;

function freeUnitsOf(army, world) {
  const unitById = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  return activeUnits(army).filter((group) => {
    const unit = unitById.get(group.id);
    return unit && isGeneralFree(unit);
  }).map((group) => ({ ...group, cell: unitById.get(group.id).cell }));
}

function planMerges(units, world) {
  const actions = [];
  const buckets = new Map();
  units.filter((group) => group.personnel < resolveDefaultPersonnel(group.unitType) / 2).forEach((group) => {
    const key = `${group.parentId ?? 'root'}:${group.unitType}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(group);
  });
  for (const bucket of buckets.values()) {
    const sorted = [...bucket].sort((left, right) => right.personnel - left.personnel);
    while (sorted.length >= 2) {
      const keep = sorted.shift();
      const index = sorted.findIndex((other) => distanceKm(world, keep.cell, other.cell) <= MERGE_KM);
      if (index < 0) continue;
      const merge = sorted.splice(index, 1)[0];
      actions.push({ kind: 'merge', keepId: keep.id, mergeId: merge.id, reason: `Spajanje ${merge.name} u ${keep.name} (${merge.personnel} + ${keep.personnel} ljudi)` });
    }
  }
  return actions;
}

// Grupisu se jedinice na vrhu vojske ili direktno u vidu vojske; novi holding ostaje pod istim roditeljem.
function planGroupings(units, branchIds) {
  const byType = new Map();
  units.filter((group) => group.parentId === null || branchIds.has(group.parentId)).forEach((group) => {
    const key = `${group.parentId ?? 'root'}:${group.unitType}`;
    if (!byType.has(key)) byType.set(key, []);
    byType.get(key).push(group);
  });
  const actions = [];
  for (const list of byType.values()) {
    for (let index = 0; index + GROUP_SIZE <= list.length && actions.length < MAX_GROUPINGS; index += GROUP_SIZE) {
      const chunk = list.slice(index, index + GROUP_SIZE);
      actions.push({
        kind: 'group', unitType: chunk[0].unitType, parentGroupId: chunk[0].parentId, unitIds: chunk.map((group) => group.id),
        reason: `Novi holding od ${chunk.map((group) => group.name).join(', ')}`
      });
    }
  }
  return actions;
}

function planSplits(units) {
  return units.filter((group) => group.personnel >= 2 * resolveDefaultPersonnel(group.unitType))
    .map((group) => ({ kind: 'split', groupId: group.id, reason: `Razbijanje ${group.name} (${group.personnel} ljudi) na dvije jedinice` }));
}

function planReorganize(army, world, params) {
  const units = freeUnitsOf(army, world);
  const merges = params.merge ? planMerges(units, world) : [];
  const touched = new Set(merges.flatMap((action) => [action.keepId, action.mergeId]));
  const rest = units.filter((group) => !touched.has(group.id));
  const splits = params.split ? planSplits(rest) : [];
  splits.forEach((action) => touched.add(action.groupId));
  const branchIds = new Set(army.groups.filter((group) => group.branchKind).map((group) => group.id));
  const groupings = params.group ? planGroupings(rest.filter((group) => !touched.has(group.id)), branchIds) : [];
  return [...merges, ...splits, ...groupings];
}

function minDistance(world, cell, cells) {
  return cells.reduce((best, other) => Math.min(best, distanceKm(world, cell, other)), Infinity);
}

// Blok ide u rezervni sastav kada su mu sve jedinice u radijusu svog grada i daleko od prijetnje.
function planReserveMoves(army, world, params) {
  const enemyCells = world.units.filter((unit) => world.enemyStates.has(unit.stateId) && unit.cell !== null).map((unit) => unit.cell);
  const threatCells = [...enemyCells, ...resolveFrontCells(world, world.ownStates, world.enemyStates)];
  const actions = [];
  army.groups.filter((group) => group.formationStatus === 'reserve').forEach((group) => {
    const cells = world.armyUnits.filter((unit) => unit.formationOwnerId === group.id && unit.cell !== null).map((unit) => unit.cell);
    const near = cells.some((cell) => minDistance(world, cell, enemyCells) <= params.activateKm);
    if (near || world.sectorDeficit) {
      actions.push({ kind: 'activate', groupId: group.id, reason: near ? `${group.name}: neprijatelj blize od ${params.activateKm} km` : `${group.name}: sektor fronta ima manjak snage` });
    }
  });
  if (world.sectorDeficit) return actions;
  const ownCityCells = world.cities.filter((city) => world.ownStates.has(world.holderByCell.get(city.cell))).map((city) => city.cell);
  const activeStrength = world.armyUnits.filter((unit) => unit.zone === 'active').reduce((sum, unit) => sum + unit.strength, 0);
  let remaining = activeStrength;
  const keep = activeStrength * params.keepActivePercent / 100;
  const blocks = resolveFreeBlocks(world).filter((block) => block.kind === 'ground')
    .map((block) => ({ block, far: minDistance(world, block.cell, threatCells) }))
    .filter(({ block, far }) => far > params.farKm && block.unitIds.every((id) => {
      const unit = world.armyUnits.find((entry) => entry.id === id);
      return minDistance(world, unit.cell, ownCityCells) <= world.rules.cityRadiusKm;
    }))
    .sort((left, right) => right.far - left.far);
  for (const { block, far } of blocks) {
    if (remaining - block.strength < keep) continue;
    remaining -= block.strength;
    actions.push({ kind: 'reserve', groupId: block.id, reason: `Rezervni sastav: ${Number.isFinite(far) ? `${Math.round(far)} km` : 'daleko'} od prijetnje` });
  }
  return actions;
}

export { planReorganize, planReserveMoves };
