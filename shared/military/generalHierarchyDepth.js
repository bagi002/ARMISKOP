import { isManeuver } from './generalHierarchyTree.js';

// Periodicna teritorijalna reorganizacija (REQ-SW-834): limiti formacija ostaju 2-4, ali svake dvije godine
// (prvih REORG_WINDOW_MONTHS mjeseci svakog drugog kalendarskog perioda) general u miru odvaja visak iz
// formacija sa vise od TARGET_CHILDREN clanova, u parovima iz istog okruga, pa od njih gradi nove formacije.
// Tako vojska dobija vise manjih brigada, divizija i armija (veca dubina).
const TARGET_CHILDREN = 3;
const REORG_PERIOD_MONTHS = 24;
const REORG_WINDOW_MONTHS = 6;
const MAX_DETACH_PER_TURN = 4;

function isReorganizationTime(monthIndex, atPeace) {
  return atPeace && Number.isInteger(monthIndex) && monthIndex % REORG_PERIOD_MONTHS < REORG_WINDOW_MONTHS;
}

// Kandidati za odvajanje: kod brigade prvo visak podrske, pa manevarske jedinice sa kraja.
function detachOrder(holding) {
  const children = [...holding.children];
  if (holding.level !== 1) return children.reverse();
  const support = children.filter((child) => !isManeuver(child.unitType));
  const maneuver = children.filter((child) => isManeuver(child.unitType));
  return [...support.slice(1).reverse(), ...maneuver.reverse(), ...support.slice(0, 1)];
}

function detach(branch, holding, child, actions, touched) {
  holding.children = holding.children.filter((entry) => entry !== child);
  holding.units = holding.children.flatMap((entry) => entry.units);
  holding.cells = holding.children.flatMap((entry) => entry.cells);
  child.reorganized = true;
  branch.children.push(child);
  touched.add(holding.id);
  actions.push({ kind: 'attach', groupId: child.id, parentGroupId: branch.id, reason: `Periodicna reorganizacija: ${child.name} izlazi iz ${holding.name} (nova manja formacija na teritoriji)` });
}

function oversized(branch, descendantsOf, level) {
  return descendantsOf(branch).filter((node) => node.type === 'holding' && node.level === level
    && !node.formationStatus && node.children.length > TARGET_CHILDREN && node.children.every((child) => child.movable));
}

const sameTerritory = (left, right) => left.district === undefined || left.district === null || left.district === right.district;

// Formacija sa 2+ viska daje par; dvije formacije sa po jednim viskom iz istog okruga daju po jedan clan.
function planDepthTrims(tree, descendantsOf, { atPeace, monthIndex, touched }) {
  const actions = [];
  if (!isReorganizationTime(monthIndex, atPeace)) return actions;
  const room = () => MAX_DETACH_PER_TURN - actions.length >= 2;
  for (const branch of tree.branches) {
    for (const level of [1, 2, 3]) {
      const big = oversized(branch, descendantsOf, level);
      big.filter((node) => node.children.length - TARGET_CHILDREN >= 2).forEach((node) => {
        if (room()) detachOrder(node).slice(0, 2).forEach((child) => detach(branch, node, child, actions, touched));
      });
      const single = big.filter((node) => node.children.length - TARGET_CHILDREN === 1);
      while (single.length >= 2 && room()) {
        const first = single.shift();
        const index = single.findIndex((node) => level > 1 || sameTerritory(first, node));
        if (index < 0) continue;
        const [second] = single.splice(index, 1);
        [first, second].forEach((node) => detach(branch, node, detachOrder(node)[0], actions, touched));
      }
    }
  }
  return actions;
}

export { REORG_PERIOD_MONTHS, TARGET_CHILDREN, detach, isReorganizationTime, planDepthTrims };
