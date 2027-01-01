import { STAFFING_TABLE, resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { borderCellsByNeighbor, friendlyStates } from './generalPeacePlanner.js';
import { HEAVY_UNIT_TYPES } from './generalReserveNeeds.js';
import { resolveReclaimStrength } from '../government/reclaimArmamentPolicy.js';
import { resolveRivalTarget } from './armsRivalPolicy.js';

// Trka u naoruzanju (REQ-SW-499, REQ-SW-503): drzava prati druge drzave ne samo po snazi (poeni), nego i po
// ljudstvu i po svakoj kategoriji teskog naoruzanja posebno. Cilj svake mjere je veci od prosjeka drugih drzava
// po celiji teritorije i udjela prosjeka stranih susjeda (NEIGHBOR_PARITY_SHARE).
const NEIGHBOR_PARITY_SHARE = 0.5;
// Vodstvo (REQ-SW-507): vojska sa viskom novca cilja snagu najjaceg susjeda uvecanu za ovaj faktor.
const LEAD_MARGIN = 1.1;
const CATEGORY_LABELS = Object.freeze({
  tanks: 'tenkovi', armored_vehicles: 'oklopna vozila', artillery: 'artiljerija', pvo: 'PVO', helicopters: 'helikopteri', aircraft: 'avioni'
});

const RACE_DIMENSIONS = Object.freeze([
  { key: 'strength', label: 'snaga', unitType: null, pick: (unit) => unit.strength ?? 0 },
  { key: 'personnel', label: 'ljudstvo', unitType: 'infantry', pick: (unit) => unit.personnel ?? 0 },
  ...HEAVY_UNIT_TYPES.map(({ category, unitType }) => ({
    key: category, label: CATEGORY_LABELS[category], unitType, pick: (unit) => unit.categories?.[category] ?? 0
  }))
]);

// Koliko jedna nova jedinica roda donosi u mjeri (ljudi ili komada kategorije po formacijskoj tablici).
function unitContribution(dimension) {
  if (!dimension.unitType) return 0;
  const personnel = resolveDefaultPersonnel(dimension.unitType);
  if (dimension.key === 'personnel') return personnel;
  return Math.ceil(((STAFFING_TABLE[dimension.unitType]?.[dimension.key] ?? 0) * personnel) / 100);
}

// Clanica konfederacije nema svoju vojsku, pa susjed je sila koja drzi vojsku: konfederacija ili drzava sama.
function resolveNeighborPowers(world) {
  if (!world.grid || !world.holderByCell) return new Set();
  return new Set([...borderCellsByNeighbor(world, friendlyStates(world)).keys()]
    .map((id) => world.confederationOf?.get(Number(id)) ?? Number(id))
    .filter((id) => !world.ownStates.has(id)));
}

function sumOf(units, pick) {
  return units.reduce((sum, unit) => sum + pick(unit), 0);
}

// Cilj snage prema drzaocima nasih gradova (REQ-SW-927); 0 kada takvih nema.
function reclaimTarget(world, ownStrength) {
  if (!world.reclaimHolderIds?.length) return 0;
  const totals = new Map();
  world.units.forEach((unit) => totals.set(Number(unit.stateId), (totals.get(Number(unit.stateId)) ?? 0) + (unit.strength ?? 0)));
  return resolveReclaimStrength(world.reclaimHolderIds, totals, ownStrength);
}

// Snaga najjace susjedne sile (bez susjeda: najjace strane drzave).
function strongestPowerStrength(world, powers, foreignStates) {
  const ids = powers.size ? powers : foreignStates;
  const totals = new Map();
  world.units.filter((unit) => ids.has(Number(unit.stateId)))
    .forEach((unit) => totals.set(unit.stateId, (totals.get(unit.stateId) ?? 0) + (unit.strength ?? 0)));
  return Math.max(0, ...totals.values());
}

// Premijer je odlučio koliku vojsku država plaća (REQ-SW-1524): cilj snage je iz budžeta, a sastav prati susjede.
// Bez novca za rast nema ni manjka.
function resolveDecidedRace(world, ownUnits, peers) {
  const strengthOf = (units) => sumOf(units, (unit) => unit.strength ?? 0);
  const own = strengthOf(ownUnits);
  const target = world.defenseTarget.grows ? Math.max(own, world.defenseTarget.strength) : own;
  const scale = strengthOf(peers) > 0 ? target / strengthOf(peers) : 0;
  return RACE_DIMENSIONS.map((dimension) => {
    const have = sumOf(ownUnits, dimension.pick);
    const wanted = dimension.key === 'strength' ? target : scale * sumOf(peers, dimension.pick);
    return {
      key: dimension.key, label: dimension.label, unitType: dimension.unitType, own: have, target: wanted,
      gap: target > own ? Math.max(0, wanted - have) : 0, ratio: wanted > 0 ? have / wanted : Infinity, perUnit: unitContribution(dimension)
    };
  });
}

// [{ key, label, unitType, own, target, gap, ratio, perUnit }] za drzavu ove vojske; lead dize cilj snage
// na LEAD_MARGIN x snaga najjaceg susjeda.
function resolveArmsRace(world, { lead = false } = {}) {
  const ownCells = [...world.ownStates].reduce((sum, id) => sum + (world.cellCounts.get(Number(id)) ?? 0), 0);
  const ownUnits = world.units.filter((unit) => unit.stateId === world.stateId);
  const foreignStates = new Set();
  let foreignCells = 0;
  world.cellCounts.forEach((cells, stateId) => {
    if (world.ownStates.has(Number(stateId)) || cells <= 0) return;
    foreignStates.add(Number(stateId));
    foreignCells += cells;
  });
  const foreignUnits = world.units.filter((unit) => foreignStates.has(unit.stateId));
  const powers = resolveNeighborPowers(world);
  const neighborUnits = world.units.filter((unit) => powers.has(Number(unit.stateId)));
  if (world.defenseTarget) return resolveDecidedRace(world, ownUnits, neighborUnits.length ? neighborUnits : foreignUnits);
  const leadStrength = lead ? LEAD_MARGIN * strongestPowerStrength(world, powers, foreignStates) : 0;
  // Rival slicne velicine (REQ-SW-886): postepeno pracenje jakog susjeda, samo za snagu.
  const rival = resolveRivalTarget(world, powers, ownCells, sumOf(ownUnits, (unit) => unit.strength ?? 0));
  return RACE_DIMENSIONS.map((dimension) => {
    const perCell = foreignCells > 0 ? (sumOf(foreignUnits, dimension.pick) / foreignCells) * ownCells : 0;
    const neighbor = powers.size ? (NEIGHBOR_PARITY_SHARE * sumOf(neighborUnits, dimension.pick)) / powers.size : 0;
    const own = sumOf(ownUnits, dimension.pick);
    const strengthTargets = dimension.key === 'strength' ? [leadStrength, rival?.target ?? 0, reclaimTarget(world, own)] : [];
    const target = Math.max(perCell, neighbor, ...strengthTargets);
    return {
      key: dimension.key, label: dimension.label, unitType: dimension.unitType, own, target,
      gap: Math.max(0, target - own), ratio: target > 0 ? own / target : Infinity, perUnit: unitContribution(dimension),
      ...(dimension.key === 'strength' && rival ? { rival } : {})
    };
  });
}

// "tenkovi 0/12, ljudstvo 1800/3600" za mjere u kojima drzava zaostaje.
function describeRaceLag(race) {
  return race.filter((entry) => entry.gap > 0 && entry.key !== 'strength')
    .map((entry) => `${entry.label} ${Math.round(entry.own)}/${Math.ceil(entry.target)}`).join(', ');
}

export { CATEGORY_LABELS, LEAD_MARGIN, NEIGHBOR_PARITY_SHARE, RACE_DIMENSIONS, describeRaceLag, resolveArmsRace, resolveNeighborPowers };
