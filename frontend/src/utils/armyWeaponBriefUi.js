import { describeCategoryCount } from '../../../shared/military/armyShortagePolicy.js';
import { planReserveUpgrade } from '../../../shared/weapons/reserveUpgradePlan.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { resolveRefillable } from './armyBriefUi';
import { buildNodeCategoryTiles } from './armyNodeFormationUi';
import { resolveCategoryTotals } from './armyWeaponStackPresentationUi';
import { addShortageCover } from './armyUnitShortageUi';
import { formatRoundedNumber } from './displayNumber';
import { pickPlural } from './pluralUi';
import { formatWeaponStat } from './procurementUi';

// Naoružanje izabranog čvora kao odluka (REQ-SW-1435): šta fali, šta Rezerva može dati odmah i šta može zamijeniti jačim.
const PIECES = Object.freeze(['komad', 'komada', 'komada']);
const MAX_NAMED = 3;
const sumOf = (rows, key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
const pieces = (count) => `${formatRoundedNumber(count)} ${pickPlural(count, PIECES)}`;
const isFieldUnit = (group) => group.type === 'unit' && !group.isDefault;

// Jedinice čvora istim redom kojim ih server popunjava i mijenja, pa prijedlog i ishod imaju isti broj.
function listNodeUnits(index, node) {
  if (node.isDefault) return [];
  if (!node.isArmyRoot && node.type === 'unit') return [node];
  const roots = node.isArmyRoot ? (index.childrenByParent.get(null) ?? []).filter((group) => !group.isDefault) : [node];
  const units = [];
  roots.forEach((root) => {
    if (root.type === 'unit') units.push(root);
    const queue = [root];
    for (let at = 0; at < queue.length; at += 1) {
      (index.childrenByParent.get(Number(queue[at].id)) ?? []).forEach((child) => {
        if (child.type === 'unit') units.push(child);
        queue.push(child);
      });
    }
  });
  return units.filter(isFieldUnit);
}

const toExtreme = (stacks, isBetter) => stacks.reduce((best, stack) => {
  const points = resolveWeaponUnitPoints(stack);
  return Number(stack.quantity) > 0 && (!best || isBetter(points, best.points)) ? { name: stack.name, points } : best;
}, null);

// Red po kategoriji: ima / treba i manjak su isti račun kao na Pregledu i u Nabavci (addShortageCover, resolveRefillable).
function buildCategoryRows({ node, index, formation, incomingByNode, units, reserve }) {
  const tiles = addShortageCover(buildNodeCategoryTiles(node, formation), { node, groups: index.groups, incomingByNode });
  const holders = node.isDefault ? [node] : node.isArmyRoot && reserve ? [...units, reserve] : units;
  return tiles.map((tile) => {
    const stacks = holders.flatMap((unit) => (unit.weaponStacks ?? []).filter((stack) => stack.category === tile.value));
    const upgrade = node.isDefault ? null : planReserveUpgrade({ units, reserveStacks: reserve?.weaponStacks, category: tile.value });
    return {
      ...tile,
      weakest: toExtreme(stacks, (left, right) => left < right),
      strongest: toExtreme(stacks, (left, right) => left > right),
      points: resolveCategoryTotals(stacks).points,
      inReserve: Number(reserve?.[tile.key] ?? 0),
      refillable: tile.missing > 0 ? resolveRefillable([...units, reserve].filter(Boolean), tile.value) : 0,
      upgrade: upgrade?.quantity ? upgrade : null
    };
  });
}

// „520 pušaka, 18 oklopnih vozila i 9 artiljerijskih oruđa“; ostale kategorije su u tabeli ispod rečenice.
function listNames(rows, key) {
  const named = rows.filter((row) => row[key] > 0).sort((left, right) => right[key] - left[key]).map((row) => describeCategoryCount(row.value, row[key], row.label));
  if (named.length > MAX_NAMED) return `${named.slice(0, MAX_NAMED).join(', ')} i drugo`;
  return [named.slice(0, -1).join(', '), named.at(-1)].filter(Boolean).join(' i ');
}

function describeReserve({ army, index, reserve, rootNode }) {
  const units = listNodeUnits(index, rootNode);
  const wanted = (reserve.weaponStacks ?? []).map((stack) => stack.category);
  const refillable = [...new Set(wanted)].reduce((total, category) => total + resolveRefillable(army.groups, category), 0);
  if (refillable > 0) return { tone: 'warn', text: `${pieces(refillable)} iz Rezerve može odmah u jedinice kojima fali.`, action: 'refill', count: refillable, scope: 'army' };
  const upgrade = planReserveUpgrade({ units, reserveStacks: reserve.weaponStacks });
  if (upgrade.quantity) return { tone: 'warn', text: `Rezerva ima jače naoružanje za ${pieces(upgrade.quantity)} u jedinicama.`, action: 'upgrade', scope: 'army', upgrade };
  return { tone: 'good', text: 'Rezerva nema ništa što bi jedinicama sada popunilo manjak ili bilo jače od onoga što imaju.', action: null };
}

// Šta fali kad popuna sada ne može ništa prebaciti: ili u Rezervi nema, ili ima, a jedinica mijenja sastav ili oprema još putuje.
function describeStuck(short) {
  const isWaiting = sumOf(short, 'fromReserve') > 0;
  return `Fali ${listNames(short, 'missing')}, ${isWaiting ? 'a popuna čeka da se završi promjena sastava ili prevoz' : 'a toga u Rezervi nema'}.`;
}

// Jedna rečenica nalaza i radnja koja iz nje slijedi: popuna, pa zamjena jačim, pa narudžba.
function resolveFinding({ node, rows, units, upgrade }) {
  const missing = sumOf(rows, 'missing');
  const refillable = sumOf(rows, 'refillable');
  const short = rows.filter((row) => row.missing > 0);
  const toBuy = rows.filter((row) => row.toBuy > 0);
  if (!units.length) return { tone: 'none', text: 'Ovdje još nema jedinica, pa nema ni propisane popune.', action: null };
  if (refillable > 0) {
    const solvable = rows.filter((row) => row.refillable > 0);
    const others = short.filter((row) => row.refillable <= 0);
    return {
      tone: 'short', action: 'refill', count: refillable,
      text: `Fali ${listNames(solvable, 'missing')}, a Rezerva odmah može dati ${solvable.length === 1 ? formatRoundedNumber(refillable) : listNames(solvable, 'refillable')}.`,
      note: others.length ? describeStuck(others) : ''
    };
  }
  if (upgrade.quantity) {
    const state = missing > 0 ? describeStuck(short) : sumOf(rows, 'maximum') > 0 ? 'Sve je popunjeno.' : '';
    return { tone: missing > 0 ? 'short' : 'warn', text: `${state} Rezerva ima jače naoružanje za ${pieces(upgrade.quantity)}.`.trim(), action: 'upgrade' };
  }
  if (toBuy.length) {
    const [worst] = [...toBuy].sort((left, right) => right.toBuy - left.toBuy);
    return { tone: 'short', text: `Fali ${listNames(toBuy, 'toBuy')}, a u Rezervi toga nema.`, action: 'order', category: worst };
  }
  if (missing > 0) {
    return { tone: 'warn', text: sumOf(short, 'fromReserve') > 0 ? describeStuck(short) : `Fali ${listNames(short, 'missing')}, ali je sve već naručeno.`, action: null };
  }
  if (!sumOf(rows, 'maximum')) return { tone: 'none', text: node.type === 'unit' ? 'Jedinica nema propisanu popunu, pa ne može imati ni manjak.' : 'Jedinice ovdje nemaju propisanu popunu.', action: null };
  return { tone: 'good', text: 'Sve je popunjeno, a Rezerva nema jače naoružanje.', action: null };
}

// Sve za ploču izabranog čvora; upgrade je zbir cijelog čvora, a svaki red ima i svoj.
function buildWeaponBrief({ army, index, node, rootNode, formation, incomingByNode }) {
  const reserve = index.groups.find((group) => group.isDefault) ?? null;
  const units = listNodeUnits(index, node);
  const rows = buildCategoryRows({ node, index, formation, incomingByNode, units, reserve });
  const upgrade = planReserveUpgrade({ units, reserveStacks: reserve?.weaponStacks });
  const finding = node.isDefault ? describeReserve({ army, index, reserve: node, rootNode }) : resolveFinding({ node, rows, units, upgrade });
  const points = sumOf(rows, 'points');
  const lacksRifles = !node.isDefault && rows.some((row) => row.value === 'small_arms' && row.missing > 0);
  return {
    rows: rows.map((row) => ({ ...row, pointsShare: points > 0 ? (row.points / points) * 100 : 0 })), finding, upgrade: finding.upgrade ?? upgrade, lacksRifles,
    total: { points, hasReservePoints: Boolean(node.isArmyRoot) && resolveCategoryTotals(reserve?.weaponStacks ?? []).points > 0, count: Number(node.totalWeaponCount ?? 0), maximum: sumOf(rows, 'maximum'), missing: sumOf(rows, 'missing'), toBuy: sumOf(rows, 'toBuy'), arriving: sumOf(rows, 'arriving'), fromReserve: sumOf(rows, 'fromReserve') }
  };
}

const describeWeapon = (weapon) => (weapon ? `${weapon.name} · ${formatWeaponStat(weapon.points)}` : '—');
const describeGain = (gain) => `+${formatWeaponStat(gain)} ${pickPlural(Math.round(gain), ['poen', 'poena', 'poena'])}`;

// Jedinice od najslabije popunjene; pri istoj popuni prva je ona kojoj fali više komada. Bez propisane popune idu na kraj.
function listWeakestUnits(index, matchedGroupIds = null) {
  const missingOf = (unit) => (unit.capacity ?? []).reduce((total, row) => total + (Number(row.missing) || 0), 0);
  return index.groups.filter((group) => isFieldUnit(group) && (!matchedGroupIds || matchedGroupIds.has(Number(group.id))))
    .map((group) => ({ group, parent: index.groupsById.get(Number(group.parentGroupId)) ?? null, fill: group.fillRatio ?? null, missing: missingOf(group) }))
    .sort((left, right) => (left.fill ?? 2) - (right.fill ?? 2) || right.missing - left.missing || Number(left.group.id) - Number(right.group.id));
}

export { buildWeaponBrief, describeGain, describeWeapon, listNodeUnits, listWeakestUnits, pieces };
