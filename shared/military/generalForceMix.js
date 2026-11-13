import { STAFFING_TABLE, WEAPON_CATEGORY_ORDER, resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { resolveForceTarget } from './generalForceTarget.js';
import { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds } from './generalReserveNeeds.js';

// Sastav vojske generala (REQ-SW-498): svaka nova jedinica je rod koji najvise zaostaje za ciljnim udjelom,
// a RV (avijacija) i PVO moraju postojati u svakoj vojsci. Rod nastaje od kupljenog naoruzanja u Rezervi.
const FORCE_MIX = Object.freeze({
  infantry: 0.26, mechanized: 0.16, armored: 0.1, artillery: 0.12, air_defense: 0.12, aviation: 0.14, helicopter: 0.1
});
const REQUIRED_TYPES = Object.freeze(['aviation', 'air_defense']);
const COUNTED_AS = Object.freeze({ motorized: 'infantry', special: 'infantry' });
const MAX_PLANNED_UNITS = 3;

function countUnitTypes(army) {
  const counts = Object.fromEntries(Object.keys(FORCE_MIX).map((type) => [type, 0]));
  (army.groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault).forEach((group) => {
    const type = COUNTED_AS[group.unitType] ?? group.unitType;
    if (type in counts) counts[type] += 1;
  });
  return counts;
}

function pickNextType(counts) {
  const total = Object.values(counts).filter(Number.isFinite).reduce((sum, value) => sum + value, 0) + 1;
  return Object.keys(FORCE_MIX).sort((left, right) => (
    (FORCE_MIX[right] * total - counts[right]) - (FORCE_MIX[left] * total - counts[left])
  ))[0];
}

// Rod je dostupan kada se njegovo kljucno naoruzanje moze nabaviti (ponuda, Rezerva ili ugovor).
function isObtainable(army, unitType) {
  const key = HEAVY_UNIT_TYPES.find((entry) => entry.unitType === unitType)?.category;
  if (!key || !army.offers) return true;
  return Boolean(army.offers[key]) || (army.reserveCounts?.[key] ?? 0) > 0 || (army.pendingByCategory?.[key] ?? 0) > 0;
}

// Rodovi novih jedinica ovog poteza: prvo obavezni RV i PVO koji fale, pa manjak snage po ciljnom udjelu.
function planForceUnits(army, world) {
  const counts = countUnitTypes(army);
  const missing = world ? resolveForceTarget(world).armyMissingUnits : 0;
  const picks = REQUIRED_TYPES.filter((type) => counts[type] === 0 && isObtainable(army, type));
  picks.forEach((type) => { counts[type] += 1; });
  Object.keys(FORCE_MIX).filter((type) => !isObtainable(army, type)).forEach((type) => { counts[type] = Infinity; });
  while (picks.length < Math.min(MAX_PLANNED_UNITS, Math.max(missing, picks.length))) {
    const type = pickNextType(counts);
    picks.push(type);
    counts[type] += 1;
  }
  return picks;
}

// Naoruzanje jedne jedinice tipa po formacijskoj tablici (komada po kategoriji).
function unitWeapons(unitType, personnel = resolveDefaultPersonnel(unitType)) {
  const table = STAFFING_TABLE[unitType] ?? STAFFING_TABLE.infantry;
  return Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [
    category, category === 'small_arms' ? personnel : Math.ceil(((table[category] ?? 0) * personnel) / 100)
  ]));
}

// { units, weapons }: rodovi novih jedinica i naoruzanje za njih. Puske za vojnike koje vec trazi tesko
// naoruzanje istog roda iz Rezerve (resolveReserveSoldierNeeds) ne racunaju se dva puta.
function resolveForceWeapons(army, world) {
  const units = planForceUnits(army, world);
  const reserveSoldiers = new Map(resolveReserveSoldierNeeds(army.reserveCounts ?? {}).map((need) => [need.unitType, need.soldiers]));
  const weapons = Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, 0]));
  units.forEach((unitType) => {
    const needed = unitWeapons(unitType);
    const covered = Math.min(needed.small_arms, reserveSoldiers.get(unitType) ?? 0);
    reserveSoldiers.set(unitType, (reserveSoldiers.get(unitType) ?? 0) - covered);
    WEAPON_CATEGORY_ORDER.forEach((category) => {
      weapons[category] += category === 'small_arms' ? needed.small_arms - covered : needed[category];
    });
  });
  return { units, weapons };
}

// Upisuje plan sastava u army (forceUnits, forceWeapons, forceRifles) za kupovinu, regrutaciju i zahtjev budzeta.
function applyForcePlan(army, world) {
  const { units, weapons } = resolveForceWeapons(army, world);
  army.forceUnits = units;
  army.forceWeapons = weapons;
  army.forceRifles = weapons.small_arms;
  return army;
}

export { FORCE_MIX, REQUIRED_TYPES, applyForcePlan, countUnitTypes, planForceUnits, resolveForceWeapons, unitWeapons };
