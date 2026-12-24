// Tipovi jedinica, formacijska tablica i ljudstvo (REQ-SW-317, REQ-SW-318, REQ-SW-320, REQ-SW-322).
// Isti brojevi vaze za backend i frontend.
const WEAPON_CATEGORY_ORDER = Object.freeze([
  'small_arms', 'armored_vehicles', 'tanks', 'artillery', 'pvo', 'helicopters', 'aircraft'
]);

const PERSONNEL_LIMITS = Object.freeze({ min: 50, max: 1500 });
const MIXED_UNIT_TYPE = 'mixed';

const UNIT_TYPES = Object.freeze([
  { key: 'infantry', label: 'Pješadijska', short: 'PJ', defaultPersonnel: 600 },
  { key: 'motorized', label: 'Motorizovana', short: 'MOT', defaultPersonnel: 600 },
  { key: 'mechanized', label: 'Mehanizovana', short: 'MEH', defaultPersonnel: 550 },
  { key: 'armored', label: 'Oklopna', short: 'OK', defaultPersonnel: 450 },
  { key: 'artillery', label: 'Artiljerijska', short: 'ART', defaultPersonnel: 400 },
  { key: 'air_defense', label: 'PVO', short: 'PVO', defaultPersonnel: 300 },
  { key: 'aviation', label: 'Vazduhoplovna', short: 'VAZ', defaultPersonnel: 300 },
  { key: 'helicopter', label: 'Helikopterska', short: 'HEL', defaultPersonnel: 300 },
  { key: 'special', label: 'Specijalna', short: 'SPEC', defaultPersonnel: 200 }
]);

const UNIT_TYPE_BY_KEY = Object.freeze(Object.fromEntries(UNIT_TYPES.map((type) => [type.key, type])));

// Maksimum komada po kategoriji na 100 ljudi.
const STAFFING_TABLE = Object.freeze({
  infantry: { small_arms: 100, armored_vehicles: 2, tanks: 0, artillery: 1, pvo: 0.5, helicopters: 0, aircraft: 0 },
  motorized: { small_arms: 100, armored_vehicles: 5, tanks: 0, artillery: 1, pvo: 0.5, helicopters: 0, aircraft: 0 },
  mechanized: { small_arms: 100, armored_vehicles: 8, tanks: 2, artillery: 1, pvo: 1, helicopters: 0, aircraft: 0 },
  armored: { small_arms: 100, armored_vehicles: 3, tanks: 10, artillery: 0.5, pvo: 0.5, helicopters: 0, aircraft: 0 },
  artillery: { small_arms: 100, armored_vehicles: 2, tanks: 0, artillery: 6, pvo: 1, helicopters: 0, aircraft: 0 },
  air_defense: { small_arms: 100, armored_vehicles: 1, tanks: 0, artillery: 0, pvo: 5, helicopters: 0, aircraft: 0 },
  aviation: { small_arms: 100, armored_vehicles: 0, tanks: 0, artillery: 0, pvo: 1, helicopters: 0, aircraft: 5 },
  helicopter: { small_arms: 100, armored_vehicles: 0, tanks: 0, artillery: 0, pvo: 1, helicopters: 5, aircraft: 0 },
  special: { small_arms: 100, armored_vehicles: 3, tanks: 0, artillery: 0.5, pvo: 1, helicopters: 1, aircraft: 0 }
});

// Poginula posada po izgubljenom komadu.
const CREW_PER_WEAPON = Object.freeze({
  small_arms: 1, armored_vehicles: 2, tanks: 3, artillery: 2, pvo: 2, helicopters: 2, aircraft: 1
});

// Plata po vojniku po potezu; rezervni sastav prima udeo.
const SOLDIER_SALARY = Object.freeze({ active: 2, formationShare: 0.2 });

function isUnitType(value) {
  return Object.prototype.hasOwnProperty.call(UNIT_TYPE_BY_KEY, value);
}

function resolveUnitTypeLabel(value) {
  if (value === MIXED_UNIT_TYPE) return 'Mješovita';
  return UNIT_TYPE_BY_KEY[value]?.label ?? null;
}

// scale: udio formacije (ustanicka vojska ima manje bataljone, REQ-SW-881); nikad ispod minimuma ljudstva.
function resolveDefaultPersonnel(unitType, scale = 1) {
  const base = UNIT_TYPE_BY_KEY[unitType]?.defaultPersonnel ?? UNIT_TYPE_BY_KEY.infantry.defaultPersonnel;
  const factor = Number(scale) > 0 ? Number(scale) : 1;
  return factor === 1 ? base : Math.max(PERSONNEL_LIMITS.min, Math.round(base * factor));
}

function isValidPersonnel(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= PERSONNEL_LIMITS.min && parsed <= PERSONNEL_LIMITS.max;
}

// Vojnik je covjek sa puskom (REQ-SW-345): naoruzanih je najvise koliko ima i ljudi i pusaka.
function resolveArmedSoldiers(personnel, rifles) {
  return Math.max(0, Math.min(Math.floor(Number(personnel) || 0), Math.floor(Number(rifles) || 0)));
}

// Map kategorija -> maksimum; null znaci bez ogranicenja (Rezerva, jedinica bez tipa).
// Puske se racunaju po ljudima, a sve ostalo po naoruzanim vojnicima (rifles); bez rifles se planira
// kao da su svi naoruzani (npr. potraznja trzista).
function resolveUnitCapacity(unitType, personnel, rifles = personnel) {
  const table = STAFFING_TABLE[unitType];
  if (!table) return null;
  const people = Math.max(0, Math.floor(Number(personnel) || 0));
  const armed = resolveArmedSoldiers(people, rifles);
  return Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [
    category, Math.floor(((category === 'small_arms' ? people : armed) * (table[category] ?? 0)) / 100 + 1e-9)
  ]));
}

// Tip holdinga: tip sa vise od 50% ljudi, inace mjesovita; bez ljudi nema tipa.
function resolveHoldingUnitType(units) {
  const byType = new Map();
  let total = 0;
  for (const unit of units) {
    const people = Math.max(0, Number(unit.personnel) || 0);
    if (!isUnitType(unit.unitType) || people <= 0) continue;
    byType.set(unit.unitType, (byType.get(unit.unitType) ?? 0) + people);
    total += people;
  }
  if (total <= 0) return null;
  const [topType, topPeople] = [...byType.entries()].sort((left, right) => right[1] - left[1])[0];
  return topPeople * 2 > total ? topType : MIXED_UNIT_TYPE;
}

// Najvise dva tipa po broju ljudi (za oznaku mjesovite formacije, REQ-SW-331).
function resolveDominantUnitTypes(units) {
  const byType = new Map();
  for (const unit of units) {
    const people = Math.max(0, Number(unit.personnel) || 0);
    if (!isUnitType(unit.unitType) || people <= 0) continue;
    byType.set(unit.unitType, (byType.get(unit.unitType) ?? 0) + people);
  }
  return [...byType.entries()].sort((left, right) => right[1] - left[1]).slice(0, 2).map(([type]) => type);
}

// Popunjenost po tablici (REQ-SW-332): zbir min(ima, maksimum) kroz zbir maksimuma; null bez tablice.
function resolveStaffingFill(capacityRows) {
  let filled = 0;
  let maximum = 0;
  for (const row of capacityRows) {
    const rowMaximum = Math.max(0, Number(row.maximum) || 0);
    filled += Math.min(Math.max(0, Number(row.current) || 0), rowMaximum);
    maximum += rowMaximum;
  }
  return maximum > 0 ? filled / maximum : null;
}

function resolveCrewLosses(category, lostQuantity) {
  return Math.max(0, Math.floor(Number(lostQuantity) || 0)) * (CREW_PER_WEAPON[category] ?? 0);
}

function resolveSoldierSalary(personnel, isFormation = false) {
  const people = Math.max(0, Number(personnel) || 0);
  return people * SOLDIER_SALARY.active * (isFormation ? SOLDIER_SALARY.formationShare : 1);
}

export {
  CREW_PER_WEAPON,
  MIXED_UNIT_TYPE,
  PERSONNEL_LIMITS,
  SOLDIER_SALARY,
  STAFFING_TABLE,
  UNIT_TYPES,
  WEAPON_CATEGORY_ORDER,
  isUnitType,
  isValidPersonnel,
  resolveArmedSoldiers,
  resolveCrewLosses,
  resolveDefaultPersonnel,
  resolveDominantUnitTypes,
  resolveHoldingUnitType,
  resolveSoldierSalary,
  resolveStaffingFill,
  resolveUnitCapacity,
  resolveUnitTypeLabel
};
