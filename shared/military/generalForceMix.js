import { PERSONNEL_LIMITS, STAFFING_TABLE, WEAPON_CATEGORY_ORDER, resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { describeRaceLag } from './armsRacePolicy.js';
import { AIR_UNIT_TYPES, canFormAirBranch, resolveAirPieceRoom } from './branchBalancePolicy.js';
import { resolveForceTarget } from './generalForceTarget.js';
import { growWithSurplus } from './generalForceSurplus.js';
import { resolveFormationGaps } from './generalProcurementPlanner.js';
import { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds } from './generalReserveNeeds.js';
import { planUnForceUnits } from './unForcePolicy.js';

// Sastav vojske generala (REQ-SW-498): svaka nova jedinica je rod koji najvise zaostaje za ciljnim udjelom,
// a RV (avijacija) i PVO se prave tek kada to dozvoli odnos prema KoV (REQ-SW-765). Rod nastaje od kupljenog naoruzanja u Rezervi.
// Dok traje reforma vojske, udjeli rodova zavise od doba (army.organization, REQ-SW-1533).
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

// Zaostatak u trci (REQ-SW-503) vrijedi kao do RACE_WEIGHT jedinica manjka udjela roda.
const RACE_WEIGHT = 2;

function pickNextType(counts, lags = {}, mix = FORCE_MIX) {
  const total = Object.values(counts).filter(Number.isFinite).reduce((sum, value) => sum + value, 0) + 1;
  const score = (type) => mix[type] * total - counts[type] + RACE_WEIGHT * (lags[type] ?? 0);
  return Object.keys(mix).sort((left, right) => score(right) - score(left))[0];
}

// Rod -> zaostatak 0..1 u mjeri koju pokriva (ljudstvo -> pjesadija, kategorija -> njen rod).
function resolveRaceLags(race) {
  const lags = {};
  race.filter((entry) => entry.unitType && entry.gap > 0 && entry.target > 0).forEach((entry) => {
    lags[entry.unitType] = Math.max(lags[entry.unitType] ?? 0, Math.min(1, entry.gap / entry.target));
  });
  return lags;
}

// Posle izbora roda zaostatak se smanjuje za doprinos jedne jedinice tog roda.
function reduceLag(lags, race, unitType) {
  const entry = race.find((item) => item.unitType === unitType && item.gap > 0 && item.target > 0);
  if (entry && lags[unitType]) lags[unitType] = Math.max(0, lags[unitType] - entry.perUnit / entry.target);
}

// KF clanici vise ne dozvoljava nijedan komad tog tipa (REQ-SW-756).
function isWeaponBlocked(army, category) {
  return Boolean(army.weaponRoom) && (army.weaponRoom[category] ?? Infinity) <= 0;
}

// Rod je dostupan kada se njegovo kljucno naoruzanje moze kupiti, ili kada Rezerva i ugovori pokrivaju bar
// najmanju jedinicu (REQ-SW-503): jedan avion bez ponude na marketu ne drzi plan i novac vojske zarobljenim.
function isObtainable(army, unitType) {
  const key = HEAVY_UNIT_TYPES.find((entry) => entry.unitType === unitType)?.category;
  if (!key) return true;
  const perHundred = STAFFING_TABLE[unitType]?.[key] ?? 0;
  if (AIR_UNIT_TYPES.includes(unitType) && !canFormAirBranch(army.branchPoints)) return false;
  // Odnos KoV prema RV i PVO mora da primi bar najmanju jedinicu (REQ-SW-765).
  const blocked = isWeaponBlocked(army, key) || resolveAirPieceRoom(army, key) * 100 < PERSONNEL_LIMITS.min * perHundred;
  if (!blocked && (!army.offers || army.offers[key])) return true;
  const held = (army.reserveCounts?.[key] ?? 0) + (army.pendingByCategory?.[key] ?? 0);
  return perHundred > 0 && Math.floor((held * 100) / perHundred) >= PERSONNEL_LIMITS.min;
}

// Rodovi novih jedinica ovog poteza: prvo obavezni RV i PVO koji fale, pa manjak po ciljnom udjelu roda,
// uz prednost rodu cija kategorija (ili ljudstvo) najvise zaostaje u trci u naoruzanju.
function planForceUnits(army, world, options = {}) {
  // UN: lake mirovne snage po zaristima, bez trke u naoruzanju i obaveznih RV/PVO (REQ-SW-818).
  if (world?.isUn) return planUnForceUnits(army, world, isObtainable).units;
  const counts = countUnitTypes(army);
  const target = world ? resolveForceTarget(world, options) : null;
  const missing = target?.armyMissingUnits ?? 0;
  const race = target?.race ?? [];
  const lags = resolveRaceLags(race);
  const picks = REQUIRED_TYPES.filter((type) => counts[type] === 0 && isObtainable(army, type));
  picks.forEach((type) => {
    counts[type] += 1;
    reduceLag(lags, race, type);
  });
  Object.keys(FORCE_MIX).filter((type) => !isObtainable(army, type)).forEach((type) => { counts[type] = Infinity; });
  const wanted = Math.max(Math.min(MAX_PLANNED_UNITS, Math.max(missing, picks.length)), options.minUnits ?? 0);
  while (picks.length < wanted) {
    const type = pickNextType(counts, lags, army.organization?.forceMix);
    picks.push(type);
    counts[type] += 1;
    reduceLag(lags, race, type);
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

// Vodstvo ne smije trositi sav budzet na vojsku: cijela popuna plana staje u LEAD_SPEND_SHARE raspolozivog novca.
const LEAD_SPEND_SHARE = 0.5;

function canAffordLead(army, weapons) {
  if (!army.offers || !army.pendingByCategory || !army.reserveCounts || !(army.spendable > 0)) return false;
  const gaps = resolveFormationGaps({ ...army, forceWeapons: weapons });
  const cost = WEAPON_CATEGORY_ORDER.reduce((sum, category) => sum + gaps[category] * (army.offers[category]?.price ?? 0), 0);
  return cost <= army.spendable * LEAD_SPEND_SHARE;
}

// { units, weapons }: rodovi novih jedinica i naoruzanje za njih. Puske za vojnike koje vec trazi tesko
// naoruzanje istog roda iz Rezerve (resolveReserveSoldierNeeds) ne racunaju se dva puta.
function resolveForceWeapons(army, world, options = {}) {
  const units = planForceUnits(army, world, options);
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

// Rod bez ponude na marketu (REQ-SW-515): obavezni RV/PVO koji fale i rodovi koji zaostaju u trci traze tender za
// naoruzanje jedne jedinice; plan sastava takav rod ne bira, pa bez tendera nikad ne bi nastao.
function resolveForceTenders(army, world) {
  if (!army.offers) return [];
  const counts = countUnitTypes(army);
  const lags = world ? resolveRaceLags(resolveForceTarget(world).race) : {};
  const open = new Set(army.openTenderCategories ?? []);
  return HEAVY_UNIT_TYPES.filter(({ unitType, category }) => !open.has(category) && !isWeaponBlocked(army, category) && !isObtainable(army, unitType)
    && resolveAirPieceRoom(army, category) > 0
    && ((REQUIRED_TYPES.includes(unitType) && counts[unitType] === 0) || (lags[unitType] ?? 0) > 0))
    .map(({ unitType, category }) => {
      const held = (army.reserveCounts?.[category] ?? 0) + (army.pendingByCategory?.[category] ?? 0);
      return { unitType, category, quantity: Math.min(army.weaponRoom?.[category] ?? Infinity, resolveAirPieceRoom(army, category), Math.max(1, unitWeapons(unitType)[category] - held)) };
    });
}

const NO_NEW_UNITS = Object.freeze({
  forceGrowth: false, forceUnits: Object.freeze([]), forceWeapons: Object.freeze({}), forceRifles: 0, forceLead: false, forceRaceLag: '',
  forceTenders: Object.freeze([])
});

// Upisuje plan sastava u army (forceUnits, forceWeapons, forceRifles) za kupovinu, regrutaciju i zahtjev budzeta.
// allowLead (REQ-SW-507): vodstvo samo kada vojska ima visak novca; zahtjev budzeta ga ne racuna (allowLead false),
// a ni rast iz viska novca (growth, REQ-SW-518).
function applyForcePlan(army, world, { allowLead = true, growth = null } = {}) {
  // Reforma (REQ-SW-1532): prvo se popunjavaju postojeće jedinice, pa se nove ne planiraju.
  if (army.reformHold) return Object.assign(army, NO_NEW_UNITS);
  let plan = resolveForceWeapons(army, world);
  let lead = false;
  const plain = Boolean(world?.isUn);
  if (allowLead && !plain && world && canAffordLead(army, plan.weapons)) {
    const leadPlan = resolveForceWeapons(army, world, { lead: true });
    if (leadPlan.units.length > plan.units.length && canAffordLead(army, leadPlan.weapons)) {
      plan = leadPlan;
      lead = true;
    }
  }
  let grown = false;
  if (allowLead && !plain && growth) {
    ({ plan, grown } = growWithSurplus(army, plan, growth, (minUnits) => resolveForceWeapons(army, world, { lead, minUnits })));
  }
  army.forceGrowth = grown;
  army.forceUnits = plan.units;
  army.forceWeapons = plan.weapons;
  army.forceRifles = plan.weapons.small_arms;
  army.forceLead = lead;
  army.forceRaceLag = world && !plain ? describeRaceLag(resolveForceTarget(world, { lead }).race) : '';
  army.forceTenders = plain ? [] : resolveForceTenders(army, world);
  return army;
}

export {
  FORCE_MIX, REQUIRED_TYPES, applyForcePlan, countUnitTypes, planForceUnits, resolveForceTenders, resolveForceWeapons, unitWeapons
};
