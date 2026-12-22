import { formatRoundedNumber } from './displayNumber.js';
import { pickPlural } from './pluralUi.js';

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

const CATEGORY_NOUNS = Object.freeze({
  small_arms: ['puška', 'puške', 'pušaka'],
  armored_vehicles: ['oklopno vozilo', 'oklopna vozila', 'oklopnih vozila'],
  artillery: ['artiljerijsko oruđe', 'artiljerijska oruđa', 'artiljerijskih oruđa'],
  tanks: ['tenk', 'tenka', 'tenkova'],
  helicopters: ['helikopter', 'helikoptera', 'helikoptera'],
  aircraft: ['avion', 'aviona', 'aviona']
});

function countCategory({ value, label }, count) {
  const nouns = CATEGORY_NOUNS[value];
  return `${formatRoundedNumber(count)} ${nouns ? pickPlural(count, nouns) : label}`;
}

// Stvarni manjak kategorije kao odluka (REQ-SW-1374): samo ono što ne pokrivaju Rezerva i narudžbe, najveći prvi.
function buildShortageAttention(shortage = []) {
  return shortage.filter(({ toBuy }) => toBuy > 0).sort((left, right) => right.toBuy - left.toBuy).map((row) => {
    const amount = countCategory(row, row.toBuy);
    const covered = [row.fromReserve > 0 ? `Rezerva pokriva ${formatRoundedNumber(row.fromReserve)}` : '', row.arriving > 0 ? `naručeno ${formatRoundedNumber(row.arriving)}` : ''].filter(Boolean);
    return { key: `category-${row.value}`, kind: 'category', category: row.value, label: row.label, title: `Fali ${amount}`,
      description: `Manjak u ${formatRoundedNumber(row.unitCount)} ${pickPlural(row.unitCount, ['jedinici', 'jedinice', 'jedinica'])}${covered.length ? ` · ${covered.join(', ')}` : ''}`, action: `Naruči ${amount}` };
  });
}

function buildArmyAttention(army, currentYear, shortage = []) {
  const units = (army.groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault && !group.isReserve);
  const shortages = units.map((group) => ({ group, fill: resolveUnitFill(group) }))
    .filter(({ fill }) => fill !== null && fill < LOW_FILL)
    .sort((left, right) => left.fill - right.fill)
    .map(({ group, fill }) => ({ key: `unit-${group.id}`, kind: 'unit', groupId: group.id,
      title: group.name, description: `Popuna ${Math.round(fill * 100)}% · ispod 70% formacije`, action: 'Popuni jedinicu' }));
  const equipment = (army.weaponStacks ?? []).filter((stack) => Number(stack.quantity) > 0).flatMap((stack) => {
    const worn = stack.conditionPercent != null && Number(stack.conditionPercent) < LOW_CONDITION;
    const old = Number(stack.purchaseYear) > 0 && Number(currentYear) - Number(stack.purchaseYear) >= OLD_WEAPON_YEARS
      && Number(stack.modernizationLevel ?? 0) === 0;
    if (!worn && !old) return [];
    return [{ key: `stack-${stack.id}`, kind: 'weapon', stack,
      title: stack.name, description: worn ? `Stanje ${Math.round(stack.conditionPercent)}% · potrebno obnavljanje` : 'Najmanje 20 godina od kupovine · bez modernizacije',
      action: Number(stack.modernizationLevel ?? 0) < 3 ? 'Modernizuj' : 'Povuci / prodaj' }];
  });
  return [...shortages, ...buildShortageAttention(shortage), ...equipment];
}

export { LOW_CONDITION, LOW_FILL, buildArmyAttention, buildShortageAttention, resolveArmyEngagements, resolveUnitFill };
