import { resolveLevelNoun } from '../weapons/unitNamingPolicy.js';
import { buildArmyTree, canJoin, descendantsOf, isManeuver, nodeDistance } from './generalHierarchyTree.js';
import { annotateDistricts, formDistrictGroups, maxSpreadKm, resolveHierarchyDistricts, withinSpread } from './generalHierarchyDistricts.js';
import { detach, planDepthTrims } from './generalHierarchyDepth.js';
import { planDistrictReleases } from './generalDistrictBalance.js';
import { HIGHER_GROUP_SIZE, airFamily, markAirBranch, meetsLevelThreshold, sameAirFamily, spreadLimitKm } from './generalHierarchyHigher.js';

// Rast hijerarhije vojske (REQ-SW-517). U svakom vidu general, nivo po nivo: rasformira formacije sa
// najvise jednom podjedinicom, slobodne cvorove pripaja najblizoj nepopunjenoj formaciji viseg nivoa i od
// ostatka formira nove (brigade po 3, divizije i armije u parovima, REQ-SW-816). Visi nivo nastaje tek kada
// vid ima dovoljno jedinica (armija: 4 divizije); radijus divizije je dvostruki, a armije cetvorostruki.
const GROUP_SIZE = 3;
const MAX_CHILDREN = 4;
// Puna kopnena brigada smije primiti i petu jedinicu koja nema partnera za novu brigadu (REQ-SW-731).
const OVERFLOW_CHILDREN = 5;
const MAX_ACTIONS = 6;
const MAX_LEVEL = 3;
const DEFAULT_BRIGADE_KM = 150;
// Issue #232: u miru je brigada teritorijalna (jedinice ciji su garnizoni u radijusu brigade).
const PEACE_RADIUS_FACTOR = 1;
// Formacija u miru razmaknuta vise od dva radijusa svog nivoa se rasformira i clanovi se ponovo grupisu.
const PEACE_SPREAD_FACTOR = 2;
const MIN_BRIGADE_MANEUVER = 2;
// RV i PVO: vojske obicno imaju 1-2 eskadrile po tipu, pa je i puk vec od 2 jedinice (REQ-SW-730);
// avioni i helikopteri mogu u isti mjesoviti puk, PVO posebno (REQ-SW-816).
const MIN_BRIGADE_AIR = 2;

// Brigada: manevarske jedinice i najvise jedna jedinica podrske; bez manevarskih (i u RV i PVO) samo jedan tip.
function fitsBrigade(types, branchKind, { maxChildren = MAX_CHILDREN, maxSupport = 1 } = {}) {
  if (types.length > maxChildren) return false;
  if (branchKind === 'air') return new Set(types.map(airFamily)).size === 1;
  if (types.every((type) => !isManeuver(type))) return new Set(types).size === 1;
  return types.filter((type) => !isManeuver(type)).length <= maxSupport;
}

const levelNoun = (level, members) => resolveLevelNoun(level, members[0]?.units[0]?.unitType ?? null);

// spreadKm[nivo - 1]: u miru i formacija ciji su garnizoni razbacani po drzavi (Issue #232); u ratu nema granice.
function planDissolves(tree, touched, world, ctx) {
  const limit = (node) => spreadLimitKm(ctx, node.level, node.children.length);
  const isSpread = (node) => !node.baseBound && !node.inAir && maxSpreadKm(world, node.cells) > limit(node);
  const holdings = tree.branches.flatMap(descendantsOf)
    .filter((node) => node.type === 'holding' && !node.formationStatus && (node.children.length <= 1 || isSpread(node)))
    .filter((node) => node.children.every((child) => child.movable));
  holdings.forEach((node) => descendantsOf(node).concat(node).forEach((entry) => touched.add(entry.id)));
  const why = (node) => (node.children.length > 1 ? 'garnizoni su predaleko jedan od drugog'
    : node.children.length ? 'ostala je jedna podjedinica' : 'nema podjedinica');
  // spread: izvrsilac smije rasformirati formaciju sa vise podjedinica (one prelaze nivo vise).
  return holdings.sort((left, right) => left.level - right.level).map((node) => ({
    kind: 'dissolve', groupId: node.id, spread: node.children.length > 1, reason: `Rasformiranje: ${node.name} (${why(node)})`
  }));
}

// U miru sa vojnim okruzima (REQ-SW-812) brigada nastaje samo od jedinica istog okruga, bez radijusa:
// raspored drzi jedinice brigade u njenom okrugu. Visi nivoi i rat koriste radijus.
// ctx.anyDistrict: rezervno pripajanje (Issue #246) - najbliza brigada bilo kog okruga, bez radijusa.
function nearest(ctx, origin, candidates, level) {
  const byDistrict = ctx.districts && level === 0 && !origin.baseBound && !origin.inAir && !ctx.anyDistrict;
  const unlimited = byDistrict || origin.inAir || (ctx.anyDistrict && level === 0);
  return candidates.filter((node) => !byDistrict || node.district === origin.district)
    .map((node) => ({ node, km: nodeDistance(ctx.world, origin, node) }))
    .filter((entry) => unlimited || entry.km <= ctx.radiusKm[level]).sort((left, right) => left.km - right.km).map((entry) => entry.node);
}

// Issue #246: drzava nastoji da su joj jedinice uvijek grupisane. Kopnena jedinica koja ni u svom okrugu ne
// nalazi brigadu ni partnera pripaja se najblizoj nepopunjenoj (pa punoj, kao peta) brigadi; raspored je
// zatim seli u okrug te brigade (REQ-SW-812).
function planFallbackAttaches(ctx, branch, loose) {
  if (!ctx.districts || branch.branchKind === 'air') return;
  ctx.anyDistrict = true;
  planAttaches(ctx, branch, 0, loose());
  planOverflow(ctx, branch, loose());
  ctx.anyDistrict = false;
}

// fits(parent, tipovi sa novom jedinicom): da li formacija prima cvor; podrazumijevano do 4 clana i sastav brigade.
function planAttaches(ctx, branch, level, loose, fits = null) {
  const accepts = fits ?? ((parent, types) => parent.children.length < MAX_CHILDREN
    && (level > 0 || fitsBrigade(types, branch.branchKind)));
  const parents = descendantsOf(branch).filter((node) => node.type === 'holding' && node.level === level + 1
    && !ctx.touched.has(node.id) && node.children.every((child) => child.level === level));
  loose.forEach((node) => {
    if (ctx.actions.length >= MAX_ACTIONS) return;
    const open = parents.filter((parent) => canJoin(node, parent)
      && accepts(parent, [...parent.children, node].map((child) => child.unitType))
      && withinSpread(ctx, [parent, node], level + 1, parent.children.length + 1));
    const [target] = nearest(ctx, node, open, level);
    if (!target) return;
    target.children.push(node);
    target.cells.push(...node.cells);
    ctx.touched.add(node.id);
    ctx.actions.push({ kind: 'attach', groupId: node.id, parentGroupId: target.id, reason: `Pripajanje: ${node.name} u ${target.name}` });
  });
}

// Siroce: jedinica koja ni posle novih brigada nema gdje ide kao peta u najblizu punu brigadu (najvise dvije podrske).
function planOverflow(ctx, branch, loose) {
  if (branch.branchKind === 'air') return;
  planAttaches(ctx, branch, 0, loose, (parent, types) => parent.children.length === MAX_CHILDREN
    && fitsBrigade(types, branch.branchKind, { maxChildren: OVERFLOW_CHILDREN, maxSupport: 2 }));
}

function emitGroup(ctx, branch, level, members) {
  members.forEach((node) => ctx.touched.add(node.id));
  ctx.actions.push({
    kind: 'group', parentGroupId: branch.id, memberIds: members.map((node) => node.id), level: level + 1,
    reason: `Nova ${levelNoun(level + 1, members)}: ${members.map((node) => node.name).join(', ')}`
  });
}

// Grupe do maxSize clanova (podrazumijevano 3); minSize je najmanji broj clanova (podrazumijevano puna trojka).
function formTriples(ctx, branch, level, pool, sameKind, minSize = GROUP_SIZE, maxSize = GROUP_SIZE) {
  const left = [...pool];
  while (left.length >= minSize && ctx.actions.length < MAX_ACTIONS) {
    const seed = left.shift();
    const near = nearest(ctx, seed, left.filter((node) => sameKind(node, seed)), level).slice(0, maxSize - 1);
    if (near.length < minSize - 1) continue;
    if (!withinSpread(ctx, [seed, ...near], level + 1)) continue;
    near.forEach((node) => left.splice(left.indexOf(node), 1));
    emitGroup(ctx, branch, level, [seed, ...near]);
  }
}

// Mjesovita brigada: 2-3 manevarske jedinice i najbliza jedinica podrske; ostatak podrske u brigade istog tipa.
function formBrigades(ctx, branch, pool) {
  const sameType = (left, right) => left.unitType === right.unitType;
  if (branch.branchKind === 'air') return formTriples(ctx, branch, 0, pool, sameAirFamily, MIN_BRIGADE_AIR);
  const maneuver = pool.filter((node) => isManeuver(node.unitType));
  const support = pool.filter((node) => !isManeuver(node.unitType));
  while (maneuver.length >= 2 && ctx.actions.length < MAX_ACTIONS) {
    const seed = maneuver.shift();
    const near = nearest(ctx, seed, maneuver, 0).slice(0, GROUP_SIZE - 1);
    const [backup] = nearest(ctx, seed, support, 0);
    const members = [seed, ...near, ...(backup ? [backup] : [])];
    // Brigada: bar 2 manevarske jedinice (uz podrsku ako je blizu), da dva bataljona ne ostanu zauvijek sama.
    if (near.length + 1 < MIN_BRIGADE_MANEUVER) continue;
    near.forEach((node) => maneuver.splice(maneuver.indexOf(node), 1));
    if (backup) support.splice(support.indexOf(backup), 1);
    emitGroup(ctx, branch, 0, members);
  }
  formTriples(ctx, branch, 0, support, sameType);
}

function planBranch(ctx, branch, params) {
  const nodes = descendantsOf(branch);
  const counts = {
    unitCount: nodes.filter((node) => node.type === 'unit').length,
    divisionCount: nodes.filter((node) => node.type === 'holding' && node.level === 2).length,
    params
  };
  for (let level = 0; level < MAX_LEVEL; level += 1) {
    const loose = () => branch.children.filter((node) => node.level === level && node.movable
      && !ctx.touched.has(node.id) && node.zoneClass !== 'empty' && !node.unplaced);
    const settled = () => loose().filter((node) => !node.reorganized); // odvojeni reorganizacijom grade novu formaciju
    const allowed = meetsLevelThreshold(branch, level, counts);
    if (level > 0 && allowed) formTriples(ctx, branch, level, loose(), () => true, HIGHER_GROUP_SIZE, HIGHER_GROUP_SIZE);
    planAttaches(ctx, branch, level, settled());
    if (!allowed) break;
    if (level === 0) {
      formBrigades(ctx, branch, loose());
      planOverflow(ctx, branch, settled());
      if (branch.branchKind !== 'air') {
        formDistrictGroups(ctx, loose(), {
          fits: (types) => fitsBrigade(types, branch.branchKind), isManeuver, maxChildren: MAX_CHILDREN,
          emit: (members) => emitGroup(ctx, branch, 0, members)
        });
      }
      planFallbackAttaches(ctx, branch, settled);
    }
  }
}

// excluded: jedinice koje ovaj potez vec spajaju ili razbijaju. Povremeno u miru visak iz prevelikih formacija (REQ-SW-834).
function planHierarchy(army, world, params = {}, excluded = new Set()) {
  const atPeace = !(world.enemyStates?.size > 0);
  const tree = buildArmyTree(army, world, { atPeace });
  markAirBranch(tree, descendantsOf);
  const touched = new Set(excluded);
  const brigadeKm = (params.brigadeKm ?? DEFAULT_BRIGADE_KM) * (atPeace ? PEACE_RADIUS_FACTOR : 1);
  const radiusKm = [brigadeKm, brigadeKm * 2, brigadeKm * 4];
  const districts = resolveHierarchyDistricts(world, atPeace);
  if (districts) annotateDistricts(tree, districts);
  // Sa okruzima brigadu na okupu drzi raspored, pa se rasformiraju samo razbacane divizije i armije.
  const spreadKm = atPeace ? radiusKm.map((km, index) => (districts && index === 0 ? Infinity : km * PEACE_SPREAD_FACTOR)) : [];
  // Divizija/armija sa 4 clana u miru mora stati u radijus svog nivoa (REQ-SW-816).
  const ctx = { world, touched, actions: [], radiusKm, districts, spreadKm, compactKm: atPeace ? radiusKm : undefined };
  const dissolves = planDissolves(tree, touched, world, ctx);
  const trims = [...planDepthTrims(tree, descendantsOf, { atPeace, monthIndex: world.monthIndex, touched }), // + REQ-SW-898
    ...planDistrictReleases(tree, descendantsOf, { world, districts, atPeace, touched, detach })];
  const levelParams = {
    brigadeMinUnits: MIN_BRIGADE_MANEUVER, divisionMinUnits: params.divisionMinUnits ?? 12, armyMinDivisions: params.armyMinDivisions
  };
  tree.branches.forEach((branch) => planBranch(ctx, branch, levelParams));
  return [...dissolves, ...trims, ...ctx.actions];
}

export {
  DEFAULT_BRIGADE_KM, GROUP_SIZE, MAX_CHILDREN, MIN_BRIGADE_AIR, MIN_BRIGADE_MANEUVER, OVERFLOW_CHILDREN,
  PEACE_RADIUS_FACTOR, PEACE_SPREAD_FACTOR, fitsBrigade, planHierarchy
};
