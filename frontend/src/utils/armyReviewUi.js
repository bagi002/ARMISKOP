import { isAtModernizationEnd } from './weaponModernizationCostUi.js';

// Pregled koristi postojece kapacitete, stanje i godinu kupovine (REQ-SW-626).
const LOW_FILL = 0.7;
const LOW_CONDITION = 70;
const OLD_WEAPON_YEARS = 20;

function resolveArmyEngagements(groups = []) {
  return new Set(groups.map((group) => group.engagedBattleId).filter((id) => id !== null && id !== undefined)).size;
}

function resolveUnitFill(group) {
  if (!Array.isArray(group.capacity)) return group.fillRatio ?? null;
  const total = group.capacity.reduce((sum, entry) => sum + Math.max(0, Number(entry.maximum) || 0), 0);
  const filled = group.capacity.reduce((sum, entry) => sum + Math.min(Math.max(0, Number(entry.current) || 0), Math.max(0, Number(entry.maximum) || 0)), 0);
  return total > 0 ? filled / total : null;
}

const isWorn = (stack) => stack.conditionPercent != null && Number(stack.conditionPercent) < LOW_CONDITION;
const isOutdated = (stack, currentYear) => Number(stack.purchaseYear) > 0 && Number(currentYear) - Number(stack.purchaseYear) >= OLD_WEAPON_YEARS
  && Number(stack.modernizationLevel ?? 0) === 0;

// Oprema koju treba obnoviti ili povući: slabo stanje ili 20 godina bez modernizacije.
function listRenewalStacks(stacks = [], currentYear) {
  return (stacks ?? []).filter((stack) => Number(stack.quantity) > 0 && (isWorn(stack) || isOutdated(stack, currentYear)));
}

function buildArmyAttention(army, currentYear) {
  const units = (army.groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault && !group.isReserve);
  const shortages = units.map((group) => ({ group, fill: resolveUnitFill(group) }))
    .filter(({ fill }) => fill !== null && fill < LOW_FILL)
    .sort((left, right) => left.fill - right.fill)
    .map(({ group, fill }) => ({ key: `unit-${group.id}`, kind: 'unit', groupId: group.id,
      title: group.name, description: `Popuna ${Math.round(fill * 100)}% · ispod 70% formacije`, action: 'Popuni jedinicu' }));
  const equipment = listRenewalStacks(army.weaponStacks, currentYear).map((stack) => ({ key: `stack-${stack.id}`, kind: 'weapon', stack,
    title: stack.name, description: isWorn(stack) ? `Stanje ${Math.round(stack.conditionPercent)}% · potrebno obnavljanje` : 'Najmanje 20 godina od kupovine · bez modernizacije',
    action: isAtModernizationEnd(stack) ? 'Povuci / prodaj' : 'Modernizuj' }));
  return [...shortages, ...equipment];
}

export { LOW_CONDITION, LOW_FILL, buildArmyAttention, isOutdated, isWorn, listRenewalStacks, resolveArmyEngagements, resolveUnitFill };
