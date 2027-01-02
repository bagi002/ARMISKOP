import { SOLDIER_SALARY, WEAPON_CATEGORY_ORDER } from '../../weapons/unitFormationPolicy.js';
import { unitWeapons } from '../generalForceMix.js';
import { CELLS_PER_BASE_UNIT } from '../generalForceTarget.js';
import { isGeneralFree } from '../generalBlocks.js';

// Reforma vojske (REQ-SW-1532): najslabije jedinice se rasformiraju, a njihovo naoružanje popunjava ostale, kad država ni
// za godinu dana ne može popuniti sve jedinice ili kad je vojska veća nego što je premijer odobrio. Ispod odobrene snage
// se ne ide: bez viška se prihvata samo jedinica čije naoružanje ostale mogu primiti, ili čiji gubitak država nadoknadi
// novcem od njenih plata. Ne pokreće se u ratu.
const TURNS_PER_YEAR = 4;
// Reforma traje: u jednom potezu najviše svaka deseta jedinica, da ljudi i naoružanje stignu na novo mjesto.
const UNITS_PER_STEP = 10;

const emptyCounts = () => Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, 0]));

function priceOf(army, category) {
  return army.offers?.[category]?.price ?? army.referencePrices?.[category] ?? 0;
}

// Slobodna mjesta u jedinicama po kategoriji, bez onoga što je već u Rezervi i u ugovorima.
function openPlaces(units, army) {
  const places = emptyCounts();
  units.forEach((unit) => WEAPON_CATEGORY_ORDER.forEach((category) => {
    places[category] += Math.max(0, (unit.capacity[category] ?? 0) - (unit.counts[category] ?? 0));
  }));
  WEAPON_CATEGORY_ORDER.forEach((category) => {
    places[category] = Math.max(0, places[category] - (army.reserveCounts?.[category] ?? 0) - (army.pendingByCategory?.[category] ?? 0));
  });
  return places;
}

// Cijena popune svih jedinica do formacijske tablice.
function resolveFillCost(units, army) {
  const places = openPlaces(units, army);
  return WEAPON_CATEGORY_ORDER.reduce((sum, category) => sum + places[category] * priceOf(army, category), 0);
}

function reformUnits(army, world) {
  const unitById = new Map((world.armyUnits ?? []).map((unit) => [unit.id, unit]));
  const stacksByGroup = new Map();
  (army.stacks ?? []).forEach((stack) => stacksByGroup.set(stack.groupId, [...(stacksByGroup.get(stack.groupId) ?? []), stack]));
  return army.groups.filter((group) => group.type === 'unit' && !group.isDefault && group.capacity && !group.phase).map((group) => {
    const unit = unitById.get(group.id);
    const points = emptyCounts();
    (stacksByGroup.get(group.id) ?? []).forEach((stack) => { points[stack.category] += stack.quantity * stack.unitPoints; });
    return {
      ...group, points, strength: Number(unit?.strength) || 0,
      isFree: Boolean(unit) && !group.engagedBattleId && (isGeneralFree(unit) || (unit.zone === 'formation' && isGeneralFree({ ...unit, zone: 'active' })))
    };
  });
}

// Koliko jedinica vrijedi prema punoj jedinici istog roda sa današnjim naoružanjem: mjeri i popunjenost i zastarjelost.
function resolveReadiness(unit, army) {
  const full = unitWeapons(unit.unitType);
  const priced = WEAPON_CATEGORY_ORDER.filter((category) => army.offers?.[category]?.points > 0 && full[category] > 0);
  const best = priced.reduce((sum, category) => sum + full[category] * army.offers[category].points, 0);
  return best > 0 ? priced.reduce((sum, category) => sum + unit.points[category], 0) / best : 1;
}

// Koliko snage ostaje bez jedinice kad se rasformira: naoružanje koje ostale ne mogu primiti čeka u Rezervi.
function lostStrength(donor, others, army) {
  const places = openPlaces(others, army);
  let total = 0;
  let lost = 0;
  WEAPON_CATEGORY_ORDER.forEach((category) => {
    const count = donor.counts[category] ?? 0;
    total += donor.points[category];
    if (count > 0) lost += donor.points[category] * (Math.max(0, count - places[category]) / count);
  });
  return total > 0 ? donor.strength * (lost / total) : 0;
}

// money: novac vojske za godinu dana poslije obaveza; slack: snaga iznad one koju je premijer odobrio; pointPrice: cijena
// poena vojske. Vraća { actions, cost, isShort, canGrow }; canGrow = vojska nije stigla do osnovne odbrane teritorije.
function planArmyReform({ army, world, money, slack = 0, pointPrice }) {
  const units = reformUnits(army, world);
  const cost = resolveFillCost(units, army);
  const ownCells = [...(world.ownStates ?? [])].reduce((sum, id) => sum + (world.cellCounts?.get(Number(id)) ?? 0), 0);
  const fewest = Math.max(1, Math.round(ownCells / CELLS_PER_BASE_UNIT / Math.max(1, world.stateArmyCount ?? 1)));
  let remaining = units;
  let allowance = Math.max(0, slack);
  const actions = [];
  const limit = Math.ceil(units.length / UNITS_PER_STEP);
  const readiness = new Map(units.map((unit) => [unit, resolveReadiness(unit, army)]));
  const order = units.filter((unit) => unit.isFree).sort((left, right) => readiness.get(left) - readiness.get(right) || left.strength - right.strength);
  for (const donor of order) {
    if (actions.length >= limit || remaining.length <= fewest || (allowance <= 0 && resolveFillCost(remaining, army) <= money)) break;
    const others = remaining.filter((unit) => unit.id !== donor.id);
    const isLastOfType = !others.some((unit) => unit.unitType === donor.unitType);
    if (isLastOfType) continue;
    const savedSalaries = donor.personnel * SOLDIER_SALARY.active * TURNS_PER_YEAR;
    const lost = Math.max(0, lostStrength(donor, others, army) - (pointPrice > 0 ? savedSalaries / pointPrice : 0));
    if (lost > allowance) continue;
    allowance -= lost;
    // Primljeno naoružanje više nije slobodno mjesto za sljedeću jedinicu.
    remaining = receiveWeapons(others, donor);
    const why = lost > 0 ? 'vojska je veća od odobrene snage' : 'naoružanje popunjava ostale jedinice';
    actions.push({
      kind: 'disband', groupId: donor.id, name: donor.name,
      reason: `Rasformirana jedinica ${donor.name} (${donor.personnel} vojnika, vrijedi ${Math.round(readiness.get(donor) * 100)}% pune jedinice): ${why}`
    });
  }
  return { actions, cost, isShort: cost > money, canGrow: units.length < fewest };
}

function receiveWeapons(units, donor) {
  const left = { ...donor.counts };
  return units.map((unit) => {
    const counts = { ...unit.counts };
    WEAPON_CATEGORY_ORDER.forEach((category) => {
      const moved = Math.min(left[category] ?? 0, Math.max(0, (unit.capacity[category] ?? 0) - (counts[category] ?? 0)));
      if (moved <= 0) return;
      counts[category] = (counts[category] ?? 0) + moved;
      left[category] -= moved;
    });
    return { ...unit, counts };
  });
}

export { TURNS_PER_YEAR, planArmyReform, resolveFillCost };
