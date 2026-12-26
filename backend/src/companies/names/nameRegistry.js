import { DEFAULT_ROLES, matchesMix, sharesRoleLine } from '../weaponRoles.js';
import { AIR_DEFENSE_NAMES } from './airDefenseNames.js';
import { AIRCRAFT_NAMES } from './aircraftNames.js';
import { ARMORED_VEHICLE_NAMES } from './armoredVehicleNames.js';
import { ARTILLERY_NAMES } from './artilleryNames.js';
import { generateFamilyRoot, generatePrototypeRoot, generateVersionName, markYear, readYearMark, resolveVariantName, stripYearMark } from './generatedNames.js';
import { HELICOPTER_NAMES } from './helicopterNames.js';
import { SMALL_ARMS_NAMES } from './smallArmsNames.js';
import { TANK_NAMES } from './tankNames.js';

// Registar stvarnih oznaka naoruzanja: porodica pripada jednoj firmi, a svaka verzija ima ulogu i godinu pojave
// prije koje se ne moze ponuditi (REQ-SW-1488).
const REGISTRY = Object.freeze({
  small_arms: SMALL_ARMS_NAMES,
  tanks: TANK_NAMES,
  armored_vehicles: ARMORED_VEHICLE_NAMES,
  artillery: ARTILLERY_NAMES,
  pvo: AIR_DEFENSE_NAMES,
  aircraft: AIRCRAFT_NAMES,
  helicopters: HELICOPTER_NAMES
});
// Porodica druge uloge dolazi u obzir kad je novija bar za ovoliko godina.
const ROLE_PENALTY_YEARS = Object.freeze({ seed: 2, successor: 6 });

function listFamilies(category, style) {
  return [...(REGISTRY[category]?.[style] ?? [])];
}

function findFamilyEntry(category, style, root) {
  return listFamilies(category, style).find((family) => family.root === root)
    ?? { root, role: DEFAULT_ROLES[category], versions: [root], years: null };
}

function resolveVersionName(family, versionIndex, style, category) {
  const index = Math.max(0, Number(versionIndex) || 0);
  return family.versions[index] ?? generateVersionName(family, index, style, category);
}

// Verzija najbliza trazenoj godini medju onima kojima je vrijeme doslo; -1 kad nijednoj nije.
function resolveDueVersion(family, maxYear, targetYear) {
  return family.years.reduce((best, year, index) => (year <= maxYear
    && (best < 0 || Math.abs(year - targetYear) <= Math.abs(family.years[best] - targetYear)) ? index : best), -1);
}

function prefersRole(category, family, { role, mix }) {
  if (mix) return matchesMix(category, family.role, mix);
  return sharesRoleLine(category, family.role, role ?? DEFAULT_ROLES[category]);
}

function createFamily(category, root, maxYear) {
  return { root, role: DEFAULT_ROLES[category], versions: [root], years: null, versionIndex: 0, name: root, year: maxYear, generated: true };
}

// Bira slobodnu porodicu cija je verzija najbliza godini maxYear - age, uz prednost trazene uloge.
// minIndex i afterYear traze noviju od postojece; bez kandidata generated: false vraca null (firma tada radi novu verziju).
function pickFamily(category, style, usedFamilies, options = {}) {
  const { minIndex = -1, afterYear = -Infinity, age = 0, generated = true, penalty = ROLE_PENALTY_YEARS.seed } = options;
  const families = listFamilies(category, style).map((family, index) => ({ ...family, index }));
  const lastYear = Math.max(...families.flatMap((family) => family.years));
  const maxYear = Math.min(options.maxYear ?? lastYear, lastYear);
  const target = maxYear - age;
  const free = families.filter((family) => !usedFamilies.has(family.root) && family.index > minIndex);
  const due = free.map((family) => ({ ...family, versionIndex: resolveDueVersion(family, maxYear, target) }))
    .filter((family) => family.versionIndex >= 0 && family.years[family.versionIndex] > afterYear)
    .map((family) => ({ ...family, distance: Math.abs(family.years[family.versionIndex] - target) + (prefersRole(category, family, options) ? 0 : penalty) }))
    .sort((left, right) => left.distance - right.distance || left.index - right.index);

  if (due.length > 0) {
    const [{ distance, ...best }] = due;
    return { ...best, name: best.versions[best.versionIndex], year: best.years[best.versionIndex], generated: false };
  }
  // Kad su sve stvarne porodice iskoriscene, niz se nastavlja oznakama firme bez obzira na izbor projekta.
  if (free.length === 0) return createFamily(category, generateFamilyRoot(category, style, usedFamilies, families.map((family) => family.root)), options.maxYear ?? lastYear);
  return generated ? createFamily(category, generatePrototypeRoot(style, usedFamilies), maxYear) : null;
}

// Godina iz koje je konstrukcija modela: stvarna godina verzije, oznaka M1947 ili zapisana godina modela.
function resolveDesignYear(category, style, product) {
  const mark = readYearMark(product?.name);
  if (mark !== null) return mark;
  const family = findFamilyEntry(category, style, product?.family);
  const index = family.versions.indexOf(product?.name);
  return (index >= 0 ? family.years?.[index] : null) ?? product?.modelYear ?? family.years?.[0] ?? null;
}

// Sljedeca verzija porodice: posljednja stvarna kojoj je vrijeme doslo, inace poboljsanje sa oznakom godine.
function resolveNextVersion({ category, style, root, versions, maxYear, year }) {
  const family = findFamilyEntry(category, style, root);
  const versionIndex = versions.reduce((max, version) => Math.max(max, version.versionIndex), -1) + 1;
  if (!family.years) return { name: resolveVersionName(family, versionIndex, style, category), versionIndex, year };

  const names = new Set(versions.map((version) => version.name));
  const lastIndex = Math.max(-1, ...versions.map((version) => family.versions.indexOf(stripYearMark(version.name))));
  const next = family.years.reduce((best, versionYear, index) => (index > lastIndex && versionYear <= maxYear ? index : best), -1);
  if (next >= 0) return { name: family.versions[next], versionIndex, year: family.years[next] };
  const latest = versions.reduce((best, version) => (!best || version.versionIndex > best.versionIndex ? version : best), null);
  return { name: markYear(latest?.name ?? family.versions[0], year, names), versionIndex, year };
}

export {
  ROLE_PENALTY_YEARS,
  findFamilyEntry,
  listFamilies,
  pickFamily,
  resolveDesignYear,
  resolveNextVersion,
  resolveVariantName,
  resolveVersionName
};
