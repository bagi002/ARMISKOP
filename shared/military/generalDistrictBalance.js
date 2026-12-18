import { isReorganizationTime } from './generalHierarchyDepth.js';
import { isManeuver, peaceAnchor } from './generalHierarchyTree.js';
import { applyMemberUnrest, districtWeight, weightedShares } from './generalMemberUnrest.js';
import { isPeaceGroundUnit } from './generalPeaceDistricts.js';

// Teritorijalna reorganizacija po okruzima (REQ-SW-898, Issue #388). Kada okrug ostane prazan, a u
// okruzima iznad udjela stoje brigade sa 3+ clana, reorganizacija iz takvih brigada odvaja par manevarskih
// bataljona (jedan po brigadi, brigada zadrzava bar 2). Odvojeni su slobodni, pa ih raspored kao par salje u
// okrug sa manjkom, gdje sljedeca reorganizacija od njih gradi novu brigadu. Radi u periodu reorganizacije
// (REQ-SW-834) ili odmah kada postoji prazan okrug kojem pripadaju bar 2 jedinice.
const MAX_RELEASE_PAIRS = 2;
const MIN_KEPT = 2;
const MIN_DEFICIT = 2;

// Udio i trenutni broj kopnenih jedinica po okrugu, kao u rasporedu (REQ-SW-812/865).
function districtBalance(world, model) {
  if (!model.unrestApplied) {
    applyMemberUnrest(world, model.posts);
    model.unrestApplied = true;
  }
  const units = world.armyUnits.filter((unit) => isPeaceGroundUnit(unit, world));
  const rows = [];
  for (const [component, districts] of model.byComponent) {
    const shares = weightedShares(model.unitCount.get(component) ?? 0, districts.map(districtWeight));
    const current = districts.map(() => 0);
    units.forEach((unit) => {
      const district = model.districtOf(peaceAnchor(unit));
      if (district && model.components.get(Number(peaceAnchor(unit))) === component) current[district.index] += 1;
    });
    districts.forEach((district, index) => rows.push({
      key: `${component}:${district.index}`, label: district.hq.label, share: shares[index], current: current[index]
    }));
  }
  return rows;
}

function donorBrigades(tree, descendantsOf, surplus, touched) {
  return tree.branches.filter((branch) => branch.branchKind === 'ground').flatMap((branch) => descendantsOf(branch)
    .filter((node) => node.type === 'holding' && node.level === 1 && !node.formationStatus && !touched.has(node.id)
      && node.children.length > MIN_KEPT && node.children.every((child) => child.movable)
      && (surplus.get(node.district) ?? 0) > 0
      && node.children.filter((child) => isManeuver(child.unitType)).length >= 2)
    .map((node) => ({ branch, node })))
    .sort((left, right) => surplus.get(right.node.district) - surplus.get(left.node.district)
      || right.node.children.length - left.node.children.length || left.node.id - right.node.id);
}

// detach(branch, holding, child, actions, touched) je isti korak kao u periodicnoj reorganizaciji.
function planDistrictReleases(tree, descendantsOf, { world, districts, atPeace, touched, detach }) {
  if (!atPeace || !districts) return [];
  const rows = districtBalance(world, districts);
  const empty = rows.some(({ share, current }) => share >= MIN_DEFICIT && current === 0);
  if (!isReorganizationTime(world.monthIndex, true) && !empty) return [];
  const deficit = rows.filter(({ share, current }) => share - current >= MIN_DEFICIT);
  const surplus = new Map(rows.map(({ key, share, current }) => [key, current - share]));
  const pairs = Math.min(MAX_RELEASE_PAIRS, deficit.length);
  const donors = donorBrigades(tree, descendantsOf, surplus, touched).slice(0, pairs * 2);
  const actions = [];
  for (let index = 0; index + 1 < donors.length; index += 2) {
    donors.slice(index, index + 2).forEach(({ branch, node }) => {
      const child = [...node.children].reverse().find((entry) => isManeuver(entry.unitType));
      detach(branch, node, child, actions, touched);
      touched.add(child.id); // ne grupise se u ovom potezu: raspored ga prvo salje u okrug sa manjkom
      actions[actions.length - 1].reason = `Teritorijalna reorganizacija: ${child.name} izlazi iz ${node.name} `
        + '(okrug iznad udjela; par ide u okrug sa manjkom i tamo gradi novu brigadu)';
    });
  }
  return actions;
}

export { districtBalance, planDistrictReleases };
