import { resolveArmyGroupDisplayName } from './armyGroupNameUi';
import { formatRoundedNumber } from './displayNumber';

// Poruke o ishodu akcija na stranici vojske; porede stanje vojske prije i posle akcije (REQ-SW-485).
function findGroup(army, groupId) {
  return army?.groups?.find((group) => Number(group.id) === Number(groupId)) ?? null;
}

function resolveReserveQuantity(army) {
  const reserve = army?.groups?.find((group) => group.isDefault) ?? null;
  return Number(reserve?.directTotalWeaponCount ?? 0);
}

// Poeni cvora; cijela vojska se racuna bez grupe Rezerva jer zamjena sa Rezervom ne mijenja zbir vojske.
function resolveNodePoints(army, node) {
  if (!node.isArmyRoot) return Number(findGroup(army, node.id)?.points ?? 0);
  return (army?.groups ?? [])
    .filter((group) => group.parentGroupId === null && !group.isDefault)
    .reduce((sum, group) => sum + Number(group.points ?? 0), 0);
}

function describeRefill(nodeName) {
  return (before, after) => {
    const moved = resolveReserveQuantity(before) - resolveReserveQuantity(after);
    return moved > 0
      ? `Popuna iz Rezerve: ${formatRoundedNumber(moved)} kom prebaceno u "${nodeName}".`
      : `Nista nije prebaceno: "${nodeName}" je popunjen ili Rezerva nema odgovarajuce naoruzanje.`;
  };
}

function describeUpgrade(node, nodeName) {
  return (before, after) => {
    const gain = resolveNodePoints(after, node) - resolveNodePoints(before, node);
    return gain >= 0.5
      ? `Modernizacija iz Rezerve: "${nodeName}" +${formatRoundedNumber(gain)} poena.`
      : `Rezerva nema jace naoruzanje za "${nodeName}".`;
  };
}

function describeElitePull(node, nodeName) {
  return (before, after) => {
    const gain = resolveNodePoints(after, node) - resolveNodePoints(before, node);
    return gain >= 0.5
      ? `Iz manje elitnih jedinica: "${nodeName}" +${formatRoundedNumber(gain)} poena (slabije naoruzanje vraceno njima).`
      : `Manje elitne jedinice nemaju jace naoruzanje za "${nodeName}".`;
  };
}

// Presortiranje cijele vojske po elitnosti: zbir poena se ne mijenja, pa se porede poeni po jedinici.
function describeEliteResort(before, after) {
  const changed = (after?.groups ?? []).filter((group) => (
    group.type === 'unit' && !group.isDefault && Math.abs(Number(group.points ?? 0) - Number(findGroup(before, group.id)?.points ?? 0)) >= 0.5
  )).length;
  return changed > 0
    ? `Vojska presortirana po elitnosti: naoruzanje je promijenjeno u ${formatRoundedNumber(changed)} jedinica (elitnije su dobile jace).`
    : 'Vojska je vec sortirana po elitnosti; nema sta da se prebaci.';
}

function describeEliteLevel(nodeName, label) {
  return `"${nodeName}" je sada ${label.toLowerCase()} jedinica.`;
}

function describeGroupMove(groupId, targetParentGroupId) {
  return (_before, after) => {
    const group = findGroup(after, groupId);
    const parent = targetParentGroupId === null ? null : findGroup(after, targetParentGroupId);
    const name = group ? resolveArmyGroupDisplayName(group) : 'Cvor';
    return `"${name}" je premjesten ${parent ? `pod "${resolveArmyGroupDisplayName(parent)}"` : 'na korenski nivo vojske'}.`;
  };
}

function describeReserveSend(stackName, quantity) {
  return `U Rezervu: ${formatRoundedNumber(quantity)} kom "${stackName}".`;
}

// Broj stavki naoruzanja (redova) u jedinicama van Rezerve; komadi u prelazu se ne racunaju.
function countUnitWeaponRows(army, node) {
  const groups = army?.groups ?? [];
  const scope = (group) => !group.isDefault && (node.isArmyRoot || isInSubtree(groups, group, node.id));
  const ids = new Set(groups.filter((group) => group.type === 'unit' && scope(group)).map((group) => Number(group.id)));
  return (army?.weaponStacks ?? []).filter((stack) => ids.has(Number(stack.groupId)) && !stack.transitKind).length;
}

function isInSubtree(groups, group, rootId) {
  const byId = new Map(groups.map((entry) => [Number(entry.id), entry]));
  for (let current = group, guard = 0; current && guard < 20; guard += 1) {
    if (Number(current.id) === Number(rootId)) return true;
    current = current.parentGroupId === null ? null : byId.get(Number(current.parentGroupId));
  }
  return false;
}

function describeConsolidation(node, nodeName) {
  return (before, after) => {
    const rowsBefore = countUnitWeaponRows(before, node);
    const rowsAfter = countUnitWeaponRows(after, node);
    return rowsAfter < rowsBefore
      ? `Naoruzanje grupisano po tipu: "${nodeName}" ${formatRoundedNumber(rowsBefore)} -> ${formatRoundedNumber(rowsAfter)} stavki.`
      : `Naoruzanje "${nodeName}" je vec grupisano ili nema sa kim da se zamijeni.`;
  };
}

export { describeConsolidation, describeEliteLevel, describeElitePull, describeEliteResort, describeGroupMove, describeRefill, describeReserveSend, describeUpgrade };
