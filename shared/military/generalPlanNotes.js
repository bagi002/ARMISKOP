import { airFamily } from './generalHierarchyHigher.js';
import { WEAPON_CATEGORY_ORDER, resolveUnitTypeLabel } from '../weapons/unitFormationPolicy.js';
import { refillUnits } from './generalLogisticsPlanner.js';
import {
  DEFAULT_BRIGADE_KM, MAX_CHILDREN, MIN_BRIGADE_AIR, MIN_BRIGADE_MANEUVER, PEACE_RADIUS_FACTOR
} from './generalHierarchyPlanner.js';
import { buildArmyTree, descendantsOf, isManeuver, nodeDistance } from './generalHierarchyTree.js';

// Napomene kada popuna i reorganizacija nemaju sta da rade (REQ-SW-732): igrac vidi zasto je izvjestaj prazan.

// Pozvati kada je planRefill vratio []: zasto nijedna jedinica nije popunjena.
function explainRefill(army, params) {
  const units = refillUnits(army);
  if (!units.length) return ['Vojska nema jedinica koje se mogu popuniti (u bici, u fazi ulaska/izlaska ili bez kapaciteta).'];
  const threshold = params.fillThresholdPercent / 100;
  const lacking = new Set();
  units.forEach((group) => WEAPON_CATEGORY_ORDER.forEach((category) => {
    const maximum = group.capacity[category] ?? 0;
    if (maximum > 0 && (group.counts[category] ?? 0) < maximum * threshold) lacking.add(category);
  }));
  if (!lacking.size) return [`Sve jedinice su iznad praga popune (${params.fillThresholdPercent}%).`];
  return [`Rezerva nema kategorija koje fale: ${[...lacking].join(', ')}.`];
}

function plannedIds(actions) {
  const ids = new Set();
  actions.forEach((action) => {
    [action.groupId, action.keepId, action.mergeId, ...(action.memberIds ?? [])].forEach((id) => {
      if (id !== undefined && id !== null) ids.add(id);
    });
  });
  return ids;
}

// Avioni i helikopteri su ista porodica za puk (REQ-SW-816), PVO posebna.
function airNotes(loose) {
  const byFamily = new Map();
  loose.forEach((node) => {
    const family = airFamily(node.unitType);
    const entry = byFamily.get(family) ?? { count: 0, label: family === 'air' ? 'avioni i helikopteri' : resolveUnitTypeLabel(node.unitType) };
    byFamily.set(family, { ...entry, count: entry.count + 1 });
  });
  return [...byFamily.values()].filter(({ count }) => count < MIN_BRIGADE_AIR).map(({ label, count }) =>
    `RV i PVO: ${label} ${count}/${MIN_BRIGADE_AIR} jedinice za puk.`);
}

function maxPairKm(world, nodes) {
  let best = Infinity;
  nodes.forEach((left, index) => nodes.slice(index + 1).forEach((right) => {
    best = Math.min(best, nodeDistance(world, left, right));
  }));
  return best;
}

function groundNotes(branch, loose, world, params) {
  const brigades = descendantsOf(branch).filter((node) => node.type === 'holding' && node.level === 1);
  const maneuver = loose.filter((node) => isManeuver(node.unitType));
  // Mir sa vojnim okruzima (REQ-SW-812): brigadu odredjuje okrug, a ne radijus.
  if (!(world.enemyStates?.size > 0) && world.cities?.length && world.holderByCell && world.ownStates) {
    return [`Mir (vojni okruzi): ${loose.length} jedinica bez brigade; brigada nastaje od najmanje ${MIN_BRIGADE_MANEUVER}`
      + ` manevarske jedinice istog okruga (${maneuver.length} slobodnih manevarskih).`];
  }
  if (brigades.length) {
    const full = brigades.every((node) => node.children.length >= MAX_CHILDREN);
    return [full
      ? `Kopnena vojska: brigade pune (${brigades.length}); ${loose.length} jedinica ceka partnera za novu brigadu.`
      : `Kopnena vojska: ${loose.length} jedinica ne staje u brigade (${brigades.length}): predaleko su ili im sastav ne odgovara.`];
  }
  if (maneuver.length < MIN_BRIGADE_MANEUVER) return [`Kopnena vojska: ${maneuver.length}/${MIN_BRIGADE_MANEUVER} manevarskih jedinica za brigadu.`];
  const atPeace = !(world.enemyStates?.size > 0);
  const radius = (params.brigadeKm ?? DEFAULT_BRIGADE_KM) * (atPeace ? PEACE_RADIUS_FACTOR : 1);
  if (maxPairKm(world, maneuver) > radius) {
    return [`Kopnena vojska: ${maneuver.length} manevarske jedinice su predaleko jedna od druge za radijus brigade (${radius} km).`];
  }
  return [];
}

// Napomene o jedinicama koje su ostale direktno pod vidom; actions su vec planirane radnje ovog poteza.
function explainHierarchy(army, world, params, actions) {
  if (params.group === false) return ['Grupisanje je iskljuceno.'];
  const planned = plannedIds(actions);
  const notes = [];
  let anyLoose = false;
  buildArmyTree(army, world, { atPeace: !(world.enemyStates?.size > 0) }).branches.forEach((branch) => {
    const all = branch.children.filter((node) => node.level === 0 && node.movable && node.zoneClass !== 'empty' && !planned.has(node.id));
    const loose = all.filter((node) => !node.unplaced);
    if (all.length > loose.length) notes.push(`Mir: ${all.length - loose.length} jedinica čeka garnizon prije grupisanja (teritorijalna formacija).`);
    if (!loose.length) return;
    anyLoose = true;
    notes.push(...(branch.branchKind === 'air' ? airNotes(loose) : branch.branchKind === 'ground' ? groundNotes(branch, loose, world, params) : []));
  });
  if (!anyLoose && !actions.length && !notes.length) return ['Struktura je vec sredjena: nema slobodnih jedinica za grupisanje.'];
  return notes;
}

export { explainHierarchy, explainRefill };
