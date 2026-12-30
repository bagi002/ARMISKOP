import { describeCategoryCount } from '../../../shared/military/armyShortagePolicy.js';
import { UNIT_TYPES } from '../../../shared/weapons/unitFormationPolicy.js';
import { buildArmyAttention } from './armyReviewUi.js';
import { armyCategoryLabels } from './simulationArmyDetailsUi.js';
import { isAtModernizationEnd } from './weaponModernizationCostUi.js';

// Pregled vojske (REQ-SW-1431): koga imam, šta mi fali i koliko vrijedi i košta.
const TYPE_LABELS = Object.freeze({
  infantry: 'Pješadijske', motorized: 'Motorizovane', mechanized: 'Mehanizovane', armored: 'Oklopne', artillery: 'Artiljerijske',
  air_defense: 'PVO', aviation: 'Avijacija', helicopter: 'Helikopterske', special: 'Specijalne', other: 'Bez vrste'
});
const TYPE_KEYS = Object.freeze([...UNIT_TYPES.map(({ key }) => key), 'other']);

const people = (unit) => Math.max(0, Number(unit.totalPersonnel ?? unit.personnel) || 0);
const total = (rows, read) => rows.reduce((sum, row) => sum + read(row), 0);

function listArmyUnits(groups) {
  return (groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault);
}

// Jedinice i ljudi po vrsti; ljudi u aktivnom i rezervnom sastavu zajedno su uvijek ukupno ljudstvo.
function summarizeForce(groups) {
  const units = listArmyUnits(groups);
  const typeOf = (unit) => (TYPE_LABELS[unit.effectiveUnitType ?? unit.unitType] ? unit.effectiveUnitType ?? unit.unitType : 'other');
  const types = TYPE_KEYS.map((key) => {
    const members = units.filter((unit) => typeOf(unit) === key);
    return { key, label: TYPE_LABELS[key], unitCount: members.length, personnel: total(members, people) };
  });
  const standby = units.filter(({ zone }) => zone === 'formation');
  const personnel = total(units, people);
  const reserve = total(standby, people);
  return {
    unitCount: units.length,
    personnel,
    active: personnel - reserve,
    reserve,
    moving: total(standby.filter(({ zonePhase }) => zonePhase), people),
    types: types.filter(({ unitCount }) => unitCount > 0),
    absent: types.filter(({ key, unitCount }) => unitCount === 0 && key !== 'other').map(({ label }) => label)
  };
}

// Koliko komada popuna zaista može prebaciti odmah: oprema u prevozu i jedinice koje mijenjaju sastav čekaju.
function resolveRefillable(groups, category) {
  const waiting = total(listArmyUnits(groups).filter(({ zonePhase }) => !zonePhase), (unit) => Number(unit.capacity?.find((row) => row.category === category)?.missing) || 0);
  const stacks = (groups ?? []).find(({ isDefault }) => isDefault)?.weaponStacks ?? [];
  return Math.min(waiting, total(stacks.filter((stack) => stack.category === category && !stack.transitKind), (stack) => Number(stack.quantity) || 0));
}

// Po kategoriji: ima cijela vojska sa Rezervom, treba jedinicama po formaciji, a stvarno fali je isti račun kao u Naoružanju i Nabavci
// (resolveArmyShortage). Najveći stvarni manjak je prvi.
function buildShortageBrief(army, shortage, formation) {
  const byValue = new Map(shortage.map((row) => [row.value, row]));
  const rows = armyCategoryLabels.map(({ key, value, label }) => {
    const short = byValue.get(value);
    const plan = formation?.rowByCategory.get(value);
    const missing = short?.missing ?? 0;
    const fromReserve = short?.fromReserve ?? 0;
    return {
      value, label, missing, fromReserve,
      have: Number(army?.[key] ?? 0),
      need: plan?.maximum ?? 0,
      excess: missing > 0 ? plan?.excess ?? 0 : 0,
      unitCount: short?.unitCount ?? 0,
      arriving: short ? Math.min(short.arriving, missing - fromReserve) : 0,
      toBuy: short?.toBuy ?? 0,
      refillable: missing > 0 ? resolveRefillable(army?.groups, value) : 0
    };
  });
  return {
    short: rows.filter(({ missing }) => missing > 0).sort((left, right) => right.toBuy - left.toBuy || right.missing - left.missing),
    full: rows.filter(({ need, missing }) => need > 0 && missing === 0),
    unused: rows.filter(({ need, missing }) => need === 0 && missing === 0)
  };
}

function describeShortage({ short }, unitCount) {
  if (unitCount === 0) return { text: 'Vojska još nema jedinica.', isShort: false };
  if (!short.length) return { text: 'Sve jedinice su popunjene.', isShort: false };
  const [worst] = short;
  return worst.toBuy > 0
    ? { text: `Najviše fali ${describeCategoryCount(worst.value, worst.toBuy, worst.label)}.`, isShort: true }
    : { text: 'Manjak pokrivaju Rezerva i narudžbe.', isShort: false };
}

// Dvije napomene koje vode na mjesto rješavanja: jedinice sa slabom popunom i istrošena ili stara oprema (REQ-SW-626).
function countAttention(army, currentYear) {
  const items = buildArmyAttention(army ?? {}, currentYear);
  const worn = items.filter(({ kind }) => kind === 'weapon');
  return { weakUnits: items.length - worn.length, wornStacks: worn.length, deadEndStacks: worn.filter(({ stack }) => isAtModernizationEnd(stack)).length };
}

export { buildShortageBrief, countAttention, describeShortage, resolveRefillable, summarizeForce };
