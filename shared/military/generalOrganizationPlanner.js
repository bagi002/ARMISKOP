import { resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { isGeneralFree } from './generalBlocks.js';
import { distanceKm } from './generalGeometry.js';
import { planHierarchy } from './generalHierarchyPlanner.js';
import { activeUnits } from './generalLogisticsPlanner.js';

// Reorganizacija (REQ-SW-396, REQ-SW-517); rezervni sastav je u generalReservePlanner.js. Razbijanje pravi jedinicu
// pored izvorne (ista formacija), pa ne dodaje nivo hijerarhiji.
const MERGE_KM = 30;

function freeUnitsOf(army, world) {
  const unitById = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  return activeUnits(army).filter((group) => {
    const unit = unitById.get(group.id);
    return unit && isGeneralFree(unit);
  }).map((group) => ({ ...group, cell: unitById.get(group.id).cell }));
}

function planMerges(units, world, scale) {
  const actions = [];
  const buckets = new Map();
  units.filter((group) => group.personnel < resolveDefaultPersonnel(group.unitType, scale) / 2).forEach((group) => {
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

// Ustanicka vojska (army.formationScale 0.5) razbija bataljone vece od dvostruke manje formacije (REQ-SW-881).
function planSplits(units, scale) {
  return units.filter((group) => group.personnel >= 2 * resolveDefaultPersonnel(group.unitType, scale))
    .map((group) => ({ kind: 'split', groupId: group.id, reason: `Razbijanje ${group.name} (${group.personnel} ljudi) na dvije jedinice` }));
}

function planReorganize(army, world, params) {
  const units = freeUnitsOf(army, world);
  const merges = params.merge ? planMerges(units, world, army.formationScale) : [];
  const touched = new Set(merges.flatMap((action) => [action.keepId, action.mergeId]));
  const rest = units.filter((group) => !touched.has(group.id));
  const splits = params.split ? planSplits(rest, army.formationScale) : [];
  splits.forEach((action) => touched.add(action.groupId));
  const hierarchy = params.group ? planHierarchy(army, world, params, touched) : [];
  return [...merges, ...splits, ...hierarchy];
}

export { planReorganize };
